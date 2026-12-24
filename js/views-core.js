/**
 * ============================================================================
 * js/views-core.js — หน้าเข้าสู่ระบบแบบกำหนดสิทธิ์, โครงสร้างเมนูไดนามิก,
 *                    Footer เต็มแนว, แดชบอร์ดวิชาการ และกำหนดส่งงาน
 * ============================================================================
 */
window.ViewsCore = (function () {
  const { esc, thaiDateFull, thaiDateShort, greeting, todayChip, daysDiffFromToday, getInitial } = Utils;

  function roleInfo(roleId) {
    return APP_CONFIG.roles.find((r) => r.id === roleId) || APP_CONFIG.roles[0];
  }

  function statusBadge(status) {
    const map = {
      submitted:       { cls: 'sub', label: 'ส่งแล้ว · รอ หน.กลุ่มสาระฯ' },
      subject_passed:  { cls: 'chk', label: 'รอ หน.งานวิชาการตรวจ' },
      academic_passed: { cls: 'chk', label: 'รอ รอง ผอ.พิจารณา' },
      deputy_passed:   { cls: 'chk', label: 'รอ ผอ.ลงนามอนุมัติ' },
      approved:        { cls: 'app', label: 'อนุมัติเรียบร้อยแล้ว' },
      revision:        { cls: 'rej', label: 'ส่งกลับแก้ไข' }
    };
    const m = map[status] || map.submitted;
    return `<span class="tag ${m.cls}">${m.label}</span>`;
  }

  function driveBadge(sub) {
    if (sub.driveStatus === 'synced' && sub.driveFileUrl) {
      return `<a class="drive-pill synced" href="${esc(sub.driveFileUrl)}" target="_blank" rel="noopener"><i class="fa-brands fa-google-drive"></i>บันทึกใน Drive แล้ว</a>`;
    }
    if (sub.driveStatus === 'error') {
      return `<span class="drive-pill err"><i class="fa-solid fa-triangle-exclamation"></i>ส่งขึ้น Drive ไม่สำเร็จ</span>`;
    }
    return `<span class="drive-pill local" title="ปลายทาง: ${esc(sub.driveFolderPath || '')}"><i class="fa-brands fa-google-drive"></i>รอซิงค์เข้า Drive</span>`;
  }

  function footerHtml(db) {
    const txt = (db.school && db.school.footerText) || APP_CONFIG.school.footerText;
    return `<footer class="app-footer no-print"><i class="fa-solid fa-graduation-cap"></i>${esc(txt)}</footer>`;
  }

  let loginViewCtrl = null;

  function refreshLoginFromStore() {
    if (loginViewCtrl && document.getElementById('loginForm')) {
      loginViewCtrl.refresh();
    } else if (!Store.getSession().loggedIn) {
      renderLogin();
    }
  }

  /**
   * หน้าเข้าสู่ระบบ — แยกแท็บ "ครู / บุคลากร" และแท็บ "ผู้บริหาร" (รองผู้อำนวยการ / ผู้อำนวยการ)
   * โดยนำรองผู้อำนวยการและผู้อำนวยการออกจากระบบครู แต่คงสิทธิ์ผู้บริหารไว้ครบถ้วน
   */
  function renderLogin() {
    let db = Store.loadDB();
    const look = ThemeEngine.getLook();
    let termInfo = Store.getTermInfo(db);
    let teacherUsers = Store.getTeachersOnly(db);
    let execUsers = Store.getExecutivesOnly(db);

    let loginTab = 'teacher'; // 'teacher' | 'exec'
    let selectedUser = teacherUsers[0] || db.users[0];
    let selectedRole = selectedUser ? selectedUser.roles[0] : 'teacher';

    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="login-shell">
        <div class="login-wrap">
          <section class="login-hero">
            <div class="tech-grid-overlay"></div>
            <div class="tech-glow-orb"></div>
            <div class="tech-scanline"></div>
            <canvas class="tech-bg-canvas" id="loginTechCanvas"></canvas>
            <div class="hero-main">
              <img class="hero-crest" id="loginHeroCrest" src="${esc(db.school.crestUrl)}" alt="ตราโรงเรียน" onerror="this.style.display='none'">
              <h1 class="hero-title" id="loginHeroDept">${esc(db.school.department)}</h1>
              <div class="hero-rule"></div>
              <p class="hero-school" id="loginHeroSchool">${esc(db.school.name)}</p>
              <p class="hero-sub" id="loginHeroSub">${esc(db.school.subtitle || APP_CONFIG.school.subtitle)}</p>
            </div>
            <div class="hero-foot" id="loginHeroFoot">${esc(db.school.affiliation)} · ${esc(termInfo.label)}</div>
          </section>

          <section class="login-panel">
            <div class="login-inner">
              <h2 style="margin:0 0 6px;font-size:25px;font-weight:700">เข้าสู่ระบบงานวิชาการ</h2>
              <p style="margin:0 0 16px;color:var(--ink-3);font-size:15px">
                เลือกกลุ่มผู้ใช้งาน เลือกชื่อ และกรอกรหัสผ่านของท่านเพื่อเข้าสู่ระบบ
              </p>

              <div class="login-tabs" id="loginModeTabs" role="tablist">
                <button type="button" class="login-tab on" data-ltab="teacher" id="loginTabTeacher" role="tab" aria-selected="true">
                  <i class="fa-solid fa-chalkboard-user"></i>ครู / บุคลากร (${teacherUsers.length})
                </button>
                <button type="button" class="login-tab" data-ltab="exec" id="loginTabExec" role="tab" aria-selected="false">
                  <i class="fa-solid fa-crown"></i>ผู้บริหาร (${execUsers.length})
                </button>
              </div>
              <div id="loginCloudNote" style="margin:-8px 0 14px;font-size:13.5px;color:var(--ink-3);display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap"></div>

              <form id="loginForm" autocomplete="off">
                <label class="fld">
                  <span class="lb" id="loginUserLabel">เลือกชื่อครู / บุคลากร</span>
                  <select class="inp" name="userId" id="loginUserSel" required></select>
                </label>

                <div class="fld">
                  <span class="lb" id="loginRoleLabel">เลือกบทบาทที่ต้องการเข้าใช้งาน (ตามสิทธิ์ที่แอดมินกำหนด)</span>
                  <div class="role-grid" id="loginRoleGrid"></div>
                </div>

                <label class="fld">
                  <span class="lb">รหัสผ่าน</span>
                  <div class="pw-wrap">
                    <input class="inp" type="password" name="pw" id="loginPwInput" value="" placeholder="กรุณากรอกรหัสผ่านของท่าน" autocomplete="new-password" required>
                    <button type="button" class="pw-eye" id="togglePwEye" aria-label="แสดงหรือซ่อนรหัสผ่าน" title="แสดง/ซ่อนรหัสผ่าน"><i class="fa-regular fa-eye"></i></button>
                  </div>
                  <span class="hint">กรุณากรอกรหัสผ่านด้วยตนเองทุกครั้งเพื่อความปลอดภัยของข้อมูล</span>
                </label>

                <button class="btn wide" type="submit"><i class="fa-solid fa-right-to-bracket"></i>เข้าสู่ระบบ</button>
              </form>

              <div style="margin-top:20px;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
                <div class="themebar" id="loginThemes">
                  <span>สีธีม:</span>
                  ${['red', 'maroon', 'green', 'blue', 'purple', 'brown'].map((k) => {
                    const th = APP_CONFIG.themes[k];
                    return `<button type="button" class="tdot ${look.theme === k ? 'on' : ''}" data-th="${k}" title="${esc(th.name)}" style="background:${th.dot}"></button>`;
                  }).join('')}
                </div>
              </div>
            </div>
          </section>
        </div>
        ${footerHtml(db)}
      </div>
    `;

    const sel = document.getElementById('loginUserSel');
    const roleGrid = document.getElementById('loginRoleGrid');
    const userLabel = document.getElementById('loginUserLabel');
    const roleLabel = document.getElementById('loginRoleLabel');
    const cloudNote = document.getElementById('loginCloudNote');
    const tabTeacherBtn = document.getElementById('loginTabTeacher');
    const tabExecBtn = document.getElementById('loginTabExec');

    function isInitialLoading() {
      const st = Store.getSyncState();
      return Store.hasCloudEndpoint(db) && st.status === 'syncing' && !st.syncedFromCloud && db.users.length <= 1;
    }

    function renderCloudNote() {
      const st = Store.getSyncState();
      if (!Store.hasCloudEndpoint(db)) {
        cloudNote.innerHTML = `<span><i class="fa-solid fa-circle-info" style="color:var(--gold);margin-right:5px"></i>ข้อมูลในเครื่องนี้ (${db.users.length} คน) · หากใช้ผ่าน GitHub Pages ให้ตั้งค่า GAS Web App URL ใน <code>js/config.js</code></span>`;
        return;
      }

      if (st.status === 'syncing') {
        cloudNote.innerHTML = `
          <span style="color:var(--brand);font-weight:600"><i class="fa-solid fa-rotate fa-spin" style="margin-right:6px"></i>กำลังโหลดรายชื่อผู้ใช้จากฐานข้อมูลกลาง...</span>`;
        return;
      }

      if (st.status === 'offline' && !st.syncedFromCloud) {
        cloudNote.innerHTML = `
          <span style="color:var(--red)"><i class="fa-solid fa-triangle-exclamation" style="margin-right:5px"></i>ดึงรายชื่อจากฐานข้อมูลกลางไม่สำเร็จ${st.lastError ? ': ' + esc(st.lastError) : ''}</span>
          <button type="button" class="lnk" id="loginSyncBtn" style="background:none;border:0;cursor:pointer;font-size:13.5px;padding:0;font-weight:600"><i class="fa-solid fa-rotate" style="margin-right:4px"></i>ลองดึงรายชื่อใหม่</button>`;
      } else {
        cloudNote.innerHTML = `
          <span><i class="fa-solid fa-cloud-check" style="color:var(--ok);margin-right:5px"></i>เชื่อมฐานข้อมูลกลางแล้ว (${db.users.length} คน)</span>
          <button type="button" class="lnk" id="loginSyncBtn" style="background:none;border:0;cursor:pointer;font-size:13.5px;padding:0"><i class="fa-solid fa-rotate" style="margin-right:4px"></i>ดึงรายชื่อล่าสุด</button>`;
      }

      const btn = document.getElementById('loginSyncBtn');
      if (btn) {
        btn.addEventListener('click', async () => {
          btn.disabled = true;
          btn.innerHTML = '<i class="fa-solid fa-rotate fa-spin" style="margin-right:4px"></i>กำลังดึงรายชื่อ...';
          const res = await Store.syncFromCloud({ force: true });
          refreshFromLatestDB();
          if (res && res.ok) {
            Utils.toast(`อัปเดตรายชื่อล่าสุดแล้ว (${res.db.users.length} คน)`);
          } else {
            Utils.toast('ไม่สามารถดึงรายชื่อจาก Google Sheets ได้' + (res && res.error ? ': ' + res.error : ''), 4500);
          }
        });
      }
    }

    function populateUsersForTab(preserveSelectedId) {
      const list = loginTab === 'exec' ? execUsers : teacherUsers;
      const loadingFirst = isInitialLoading();
      userLabel.textContent = loginTab === 'exec'
        ? 'เลือกผู้บริหาร (ผู้อำนวยการ / รองผู้อำนวยการ)'
        : 'เลือกชื่อครู / บุคลากร (หัวหน้ากลุ่มสาระฯ / หัวหน้างานวิชาการ / ครู)';
      roleLabel.textContent = loginTab === 'exec'
        ? 'สิทธิ์การเข้าใช้งานผู้บริหาร (พิจารณาและลงนามอนุมัติงานวิชาการ)'
        : 'เลือกบทบาทที่ต้องการเข้าใช้งาน (ตามสิทธิ์ที่แอดมินกำหนด)';

      if (loadingFirst) {
        sel.innerHTML = '<option value="">กำลังโหลดรายชื่อทั้งหมดจากฐานข้อมูลกลาง กรุณารอสักครู่...</option>';
        roleGrid.innerHTML = '<div class="hint"><i class="fa-solid fa-rotate fa-spin" style="margin-right:6px;color:var(--brand)"></i>กำลังซิงค์รายชื่อครูและผู้บริหารจาก Google Sheets...</div>';
        selectedUser = null;
        return;
      }

      if (!list.length) {
        sel.innerHTML = '<option value="">ไม่พบรายชื่อในกลุ่มนี้</option>';
        roleGrid.innerHTML = '<div class="hint">ยังไม่มีรายชื่อในกลุ่มนี้ (แอดมินสามารถเพิ่มได้ในหน้าตั้งค่าระบบ)</div>';
        selectedUser = null;
        return;
      }

      sel.innerHTML = list.map((u) => {
        const extra = loginTab === 'exec'
          ? u.position
          : (u.roles.filter((r) => r !== 'teacher').map((r) => roleInfo(r).short).join(', '));
        return `<option value="${esc(u.id)}">${esc(u.name)} — ${loginTab === 'exec' ? esc(u.position) : esc(u.subjectGroup) + (extra ? ' [' + esc(extra) + ']' : '')}</option>`;
      }).join('');

      const kept = preserveSelectedId && list.find((u) => u.id === preserveSelectedId);
      selectedUser = kept || list[0];
      sel.value = selectedUser.id;
      if (!kept || !selectedUser.roles.includes(selectedRole)) {
        selectedRole = selectedUser.roles[0];
      }
      renderAllowedRoles();
    }

    function renderAllowedRoles() {
      const list = loginTab === 'exec' ? execUsers : teacherUsers;
      selectedUser = list.find((u) => u.id === sel.value) || list[0];
      if (!selectedUser) return;
      const allowed = Store.normalizeRoles(selectedUser.roles, selectedUser.position);
      if (!allowed.includes(selectedRole)) selectedRole = allowed[0];

      roleGrid.innerHTML = allowed.map((rid) => {
        const r = roleInfo(rid);
        return `
          <button type="button" class="role-btn ${r.tone}" data-role="${r.id}" aria-pressed="${selectedRole === r.id ? 'true' : 'false'}">
            <i class="fa-solid ${r.icon}"></i>
            <div><b>${esc(r.label)}</b><span>${esc(r.desc)}</span></div>
          </button>`;
      }).join('');
    }

    function refreshFromLatestDB() {
      const prevSelectedId = sel.value;
      db = Store.loadDB();
      termInfo = Store.getTermInfo(db);
      teacherUsers = Store.getTeachersOnly(db);
      execUsers = Store.getExecutivesOnly(db);

      const loadingFirst = isInitialLoading();
      tabTeacherBtn.innerHTML = `<i class="fa-solid fa-chalkboard-user"></i>ครู / บุคลากร (${loadingFirst ? '...' : teacherUsers.length})`;
      tabExecBtn.innerHTML = `<i class="fa-solid fa-crown"></i>ผู้บริหาร (${loadingFirst ? '...' : execUsers.length})`;

      const crestEl = document.getElementById('loginHeroCrest');
      if (crestEl && db.school.crestUrl && crestEl.getAttribute('src') !== db.school.crestUrl) {
        crestEl.src = db.school.crestUrl;
        crestEl.style.display = '';
      }
      const deptEl = document.getElementById('loginHeroDept');
      if (deptEl) deptEl.textContent = db.school.department;
      const schoolEl = document.getElementById('loginHeroSchool');
      if (schoolEl) schoolEl.textContent = db.school.name;
      const subEl = document.getElementById('loginHeroSub');
      if (subEl) subEl.textContent = db.school.subtitle || APP_CONFIG.school.subtitle;
      const footEl = document.getElementById('loginHeroFoot');
      if (footEl) footEl.textContent = `${db.school.affiliation} · ${termInfo.label}`;

      renderCloudNote();
      populateUsersForTab(prevSelectedId);
    }

    loginViewCtrl = { refresh: refreshFromLatestDB };
    refreshFromLatestDB();

    // หากเปิดหน้า Login แล้วยังไม่เคยซิงค์จากคลาวด์ในรอบนี้ ให้เริ่มซิงค์ทันที
    const curSync = Store.getSyncState();
    if (Store.hasCloudEndpoint(db) && !curSync.syncedFromCloud && curSync.status !== 'syncing') {
      Store.syncFromCloud().then(() => refreshFromLatestDB()).catch(() => refreshFromLatestDB());
    }

    document.getElementById('loginModeTabs').addEventListener('click', (e) => {
      const btn = e.target.closest('.login-tab');
      if (!btn) return;
      loginTab = btn.dataset.ltab;
      document.querySelectorAll('#loginModeTabs .login-tab').forEach((t) => {
        const active = t === btn;
        t.classList.toggle('on', active);
        t.setAttribute('aria-selected', String(active));
      });
      const pwIn = document.getElementById('loginPwInput');
      if (pwIn) pwIn.value = '';
      populateUsersForTab();
    });

    sel.addEventListener('change', () => {
      selectedRole = '';
      const pwIn = document.getElementById('loginPwInput');
      if (pwIn) pwIn.value = '';
      renderAllowedRoles();
    });

    document.getElementById('togglePwEye').addEventListener('click', function () {
      const pwIn = document.getElementById('loginPwInput');
      if (!pwIn) return;
      const show = pwIn.type === 'password';
      pwIn.type = show ? 'text' : 'password';
      this.innerHTML = show ? '<i class="fa-regular fa-eye-slash"></i>' : '<i class="fa-regular fa-eye"></i>';
    });

    // เริ่มต้นแอนิเมชันพื้นหลังเทคโนโลยีบนหน้าแรก
    Utils.startTechBgAnimation(document.getElementById('loginTechCanvas'), { count: 48, speed: 0.45, linkDist: 145 });

    roleGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('.role-btn');
      if (!btn) return;
      selectedRole = btn.dataset.role;
      roleGrid.querySelectorAll('.role-btn').forEach((b) => b.setAttribute('aria-pressed', b === btn ? 'true' : 'false'));
    });

    document.getElementById('loginThemes').addEventListener('click', (e) => {
      const dot = e.target.closest('.tdot');
      if (!dot) return;
      ThemeEngine.saveLook({ theme: dot.dataset.th });
      document.querySelectorAll('#loginThemes .tdot').forEach((d) => d.classList.toggle('on', d === dot));
    });

    document.getElementById('loginForm').addEventListener('submit', (e) => {
      e.preventDefault();
      if (!selectedUser) {
        Utils.toast('กำลังโหลดรายชื่อผู้ใช้ กรุณารอสักครู่แล้วลองใหม่อีกครั้ง');
        return;
      }
      const pw = e.target.pw.value.trim();
      if (!pw) {
        Utils.toast('กรุณากรอกรหัสผ่านก่อนเข้าสู่ระบบ');
        return;
      }
      if (!Store.verifyPassword(selectedUser, pw, db)) {
        Utils.toast('รหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบและลองใหม่อีกครั้ง');
        const pwIn = document.getElementById('loginPwInput');
        if (pwIn) { pwIn.value = ''; pwIn.focus(); }
        return;
      }
      loginViewCtrl = null;
      Store.setSession({ userId: selectedUser.id, activeRole: selectedRole, loggedIn: true });
      Utils.toast(`เข้าสู่ระบบในฐานะ ${roleInfo(selectedRole).label} (${selectedUser.name})`);
      App.go('dash');
    });
  }

  /**
   * สร้างเมนู Sidebar แบบไดนามิกจาก db.tabs + สิทธิ์ตามบทบาทที่ใช้งานอยู่
   */
  function getNavHtml(activeKey, db, user, activeRole) {
    const enabledTabs = Store.getEnabledTabs(db);
    const termSubs = db.submissions.filter((s) => s.term === db.term);

    const item = (key, icon, label, tone, pill) => `
      <button class="nav-item ${activeKey === key ? 'on' : ''}" data-tone="${tone}" data-key="${esc(key)}" title="${esc(label)}">
        <i class="fa-solid ${icon}"></i><span>${esc(label)}</span>
        ${pill ? `<span class="pill">${pill}</span>` : ''}
      </button>`;

    // นับงานรอตรวจตามบทบาทผู้ตรวจ/ผู้บริหาร
    let reviewPending = 0;
    if (activeRole === 'head_subject') {
      reviewPending = termSubs.filter((s) => s.subjectGroup === user.subjectGroup && s.status === 'submitted').length;
    } else if (activeRole === 'head_academic') {
      reviewPending = termSubs.filter((s) => s.status === 'subject_passed' || s.status === 'submitted').length;
    } else if (activeRole === 'deputy') {
      reviewPending = termSubs.filter((s) => s.status === 'academic_passed').length;
    } else if (activeRole === 'director') {
      reviewPending = termSubs.filter((s) => s.status === 'deputy_passed').length;
    } else if (activeRole === 'admin') {
      reviewPending = termSubs.filter((s) => s.status !== 'approved').length;
    }

    // นับแท็บที่ยังไม่ได้ส่งของครูคนนี้ (เฉพาะผู้ที่ไม่ใช่ผู้บริหาร)
    const isExec = Store.isExecutive(user);
    const myDoneTabIds = new Set(termSubs.filter((s) => s.userId === user.id).map((s) => s.tabId));
    const pendingMyTabs = isExec ? 0 : enabledTabs.filter((t) => !myDoneTabIds.has(t.id)).length;

    let html = `
      <div class="nav-group">${isExec ? 'ภาพรวมผู้บริหาร' : 'ภาพรวมวิชาการ'}</div>
      ${item('dash', 'fa-gauge-high', isExec ? 'แดชบอร์ดผู้บริหาร' : 'แดชบอร์ดวิชาการ', 'violet')}
      ${!isExec ? item('tasks', 'fa-clipboard-check', 'กำหนดส่งงานวิชาการ', 'violet', pendingMyTabs || '') : ''}
      ${item('calendar', 'fa-calendar-days', 'ปฏิทินวิชาการ', 'sky')}
    `;

    // ส่วนตรวจและอนุมัติเอกสาร (แสดงเมื่อใช้งานในบทบาท หัวหน้ากลุ่มสาระฯ / หัวหน้างานวิชาการ / รอง ผอ. / ผอ. / แอดมิน)
    if (activeRole !== 'teacher') {
      const reviewLabelMap = {
        head_subject:  'ตรวจเอกสารกลุ่มสาระฯ',
        head_academic: 'ตรวจเอกสารวิชาการ',
        deputy:        'พิจารณาเสนอ ผอ.',
        director:      'ลงนามอนุมัติเอกสาร',
        admin:         'ตรวจติดตามเอกสารทั้งหมด'
      };
      html += `
        <div class="nav-group">งานตรวจและอนุมัติ (${esc(roleInfo(activeRole).short)})</div>
        ${item('review_queue', 'fa-stamp', reviewLabelMap[activeRole] || 'ตรวจเอกสารวิชาการ', 'peach', reviewPending || '')}
        ${item('school_report', 'fa-chart-column', 'รายงานสรุปทั้งโรงเรียน', 'gold')}
      `;
    }

    // จัดกลุ่มแท็บเอกสารวิชาการแบบไดนามิก (เพิ่ม-ลบ-เปลี่ยนกลุ่มได้ในหน้าตั้งค่า!)
    const groups = [];
    const groupMap = {};
    enabledTabs.forEach((t) => {
      const g = t.group || 'เอกสารวิชาการ';
      if (!groupMap[g]) {
        groupMap[g] = [];
        groups.push(g);
      }
      groupMap[g].push(t);
    });

    groups.forEach((g) => {
      html += `<div class="nav-group">${esc(g)}</div>`;
      groupMap[g].forEach((t) => {
        const cnt = isExec
          ? termSubs.filter((s) => s.tabId === t.id).length
          : termSubs.filter((s) => s.userId === user.id && s.tabId === t.id).length;
        html += item('tab:' + t.id, t.icon || 'fa-folder-open', t.title, t.tone || 'sky', cnt ? cnt : '');
      });
    });

    // หมวดส่วนตัวและตั้งค่าระบบ
    const isAdmin = Store.hasRole(user, 'admin');
    html += `
      <div class="nav-group">บัญชีและการตั้งค่า</div>
      ${item('profile', 'fa-user-gear', 'ข้อมูลส่วนตัวและลายเซ็น', 'slate')}
      ${item('look', 'fa-wand-magic-sparkles', 'ตกแต่งหน้าตาระบบ', 'slate')}
      ${isAdmin ? item('settings', 'fa-sliders', 'ตั้งค่าระบบ (แอดมิน)', 'rose') : ''}
    `;

    return html;
  }

  function renderShell(activeKey, viewTitle) {
    const db = Store.loadDB();
    const user = Store.getCurrentUser(db);
    const activeRole = Store.getActiveRole(db);
    const look = ThemeEngine.getLook();
    const roleObj = roleInfo(activeRole);
    const hasMultiRole = user.roles.length > 1;
    const isAdmin = Store.hasRole(user, 'admin');

    document.title = `${db.school.department} ${db.school.name}`;

    const termOptions = Store.getTerms(db).map((t) =>
      `<option value="${esc(t.id)}" ${t.id === db.term ? 'selected' : ''}>${esc(t.label)}</option>`
    ).join('');

    const roleSwitcherHtml = hasMultiRole ? `
      <div class="role-pill-wrap no-print" title="สลับบทบาทการใช้งานตามสิทธิ์ที่ได้รับมอบหมาย">
        <select class="role-sel" id="roleSwitchSel" aria-label="สลับบทบาทการใช้งาน">
          ${user.roles.map((rid) => `<option value="${rid}" ${rid === activeRole ? 'selected' : ''}>บทบาท: ${esc(roleInfo(rid).label)}</option>`).join('')}
        </select>
      </div>` : '';

    const app = document.getElementById('app');
    app.innerHTML = `
      <div class="shell ${look.slim ? 'slim' : ''}" id="shell">
        <div class="scrim" id="scrim" style="display:none"></div>
        <aside class="side" id="sideNav">
          <div class="brand">
            <span class="crest"><img src="${esc(db.school.crestUrl)}" alt="ตราโรงเรียน" onerror="this.style.display='none'"></span>
            <span class="bt"><b>${esc(db.school.name)}</b><span>${esc(db.school.department)}</span></span>
          </div>
          ${getNavHtml(activeKey, db, user, activeRole)}
          <div class="side-round">
            <select class="inp" id="sideTermSel" aria-label="ภาคเรียน">${termOptions}</select>
            ${hasMultiRole ? `
              <select class="inp" id="sideRoleSel" style="margin-top:8px" aria-label="บทบาท">
                ${user.roles.map((rid) => `<option value="${rid}" ${rid === activeRole ? 'selected' : ''}>${esc(roleInfo(rid).label)}</option>`).join('')}
              </select>` : ''}
          </div>
          <button class="side-slim no-print" id="slimBtn" title="ย่อหรือขยายแถบเมนู">
            <i class="fa-solid ${look.slim ? 'fa-angles-right' : 'fa-angles-left'}"></i><span>ย่อแถบเมนู</span>
          </button>
          <div class="side-foot">
            ภาคเรียน <b style="color:var(--sidefg)">${esc(db.term)}</b>
            <div id="syncStatusBadge" style="margin-top:4px;font-size:11.5px;opacity:.92">
              ${Store.hasCloudEndpoint(db)
                ? `<i class="fa-solid fa-cloud-check"></i> ซิงค์พร้อมหลายคน (v${db.dbVersion || 1})`
                : '<i class="fa-solid fa-hard-drive"></i> โหมดเครื่องนี้ (รอผูก Sheets)'}
            </div>
          </div>
        </aside>

        <div class="main">
          <header class="topbar">
            <button class="tb-btn menu-toggle" id="mbtn" aria-label="เปิดเมนู"><i class="fa-solid fa-bars"></i></button>
            <h1 id="viewTitle">${esc(viewTitle)}</h1>
            ${roleSwitcherHtml}
            <select class="inp" id="roundSel" aria-label="ภาคเรียน">${termOptions}</select>
            <button class="tb-btn no-print" id="refresh" title="รีเฟรชข้อมูล" aria-label="รีเฟรชข้อมูล"><i class="fa-solid fa-rotate"></i></button>
            <button class="tb-btn no-print" id="themebtn" title="ตั้งค่าธีมสี" aria-label="ตั้งค่าธีมสี"><i class="fa-solid fa-palette"></i></button>
            <div class="prof no-print" id="prof">
              <button class="prof-btn" id="profBtn" aria-haspopup="menu" aria-expanded="false">
                <span class="avatar">${esc(getInitial(user.name))}</span>
                <span class="pn"><b>${esc(user.name)}</b><em>${esc(roleObj.short)} · ${esc(user.subjectGroup)}</em></span>
                <i class="fa-solid fa-chevron-down cv"></i>
              </button>
              <div class="prof-menu" id="profMenu" style="display:none">
                <div class="ph">
                  <b>${esc(user.name)}</b>
                  <span>สิทธิ์ปัจจุบัน: ${esc(roleObj.label)}</span>
                </div>
                ${hasMultiRole ? user.roles.filter((r) => r !== activeRole).map((rid) => `
                  <button data-switch-role="${rid}"><i class="fa-solid ${roleInfo(rid).icon}"></i>สลับเป็น: ${esc(roleInfo(rid).label)}</button>
                `).join('') : ''}
                <button data-go="profile"><i class="fa-solid fa-id-card"></i>ข้อมูลส่วนตัวและลายเซ็น</button>
                <button data-go="look"><i class="fa-solid fa-wand-magic-sparkles"></i>ตกแต่งหน้าตาระบบ</button>
                <button id="pmTheme"><i class="fa-solid fa-palette"></i>ตั้งค่าธีมสี</button>
                ${isAdmin ? `<button data-go="settings"><i class="fa-solid fa-sliders"></i>ตั้งค่าระบบ (แอดมิน)</button>` : ''}
                <button class="danger" id="pmOut"><i class="fa-solid fa-arrow-right-from-bracket"></i>เปลี่ยนผู้ใช้ / ออกจากระบบ</button>
              </div>
            </div>
          </header>

          <div class="content" id="content" data-view="${esc(activeKey)}"></div>
          ${footerHtml(db)}
        </div>
      </div>
    `;

    // Bind navigation & topbar events
    const shell = document.getElementById('shell');
    const side = document.getElementById('sideNav');
    const scrim = document.getElementById('scrim');

    function closeMobileNav() {
      side.classList.remove('open');
      scrim.style.display = 'none';
    }
    document.getElementById('mbtn').addEventListener('click', () => {
      const open = side.classList.toggle('open');
      scrim.style.display = open ? 'block' : 'none';
    });
    scrim.addEventListener('click', closeMobileNav);

    side.querySelectorAll('button.nav-item[data-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeMobileNav();
        const k = btn.dataset.key;
        if (k.startsWith('tab:')) App.go('tab', { id: k.slice(4) });
        else App.go(k);
      });
    });

    document.getElementById('slimBtn').addEventListener('click', () => {
      const nextSlim = !shell.classList.contains('slim');
      shell.classList.toggle('slim', nextSlim);
      ThemeEngine.saveLook({ slim: nextSlim });
      const icon = document.querySelector('#slimBtn i');
      if (icon) icon.className = 'fa-solid ' + (nextSlim ? 'fa-angles-right' : 'fa-angles-left');
    });

    async function onTermChange(val) {
      await Store.mutate('saveTerms', { term: val });
      Utils.toast('สลับเป็นภาคเรียน ' + val);
      App.reloadCurrent();
    }
    document.getElementById('roundSel').addEventListener('change', (e) => onTermChange(e.target.value));
    const sideTerm = document.getElementById('sideTermSel');
    if (sideTerm) sideTerm.addEventListener('change', (e) => onTermChange(e.target.value));

    function switchRole(newRole) {
      if (!Store.hasRole(user, newRole)) {
        Utils.toast('บัญชีนี้ไม่ได้รับสิทธิ์บทบาทดังกล่าว');
        return;
      }
      Store.setSession({ userId: user.id, activeRole: newRole, loggedIn: true });
      Utils.toast('สลับบทบาทเป็น: ' + roleInfo(newRole).label);
      App.go('dash');
    }
    const roleSel = document.getElementById('roleSwitchSel');
    if (roleSel) roleSel.addEventListener('change', (e) => switchRole(e.target.value));
    const sideRole = document.getElementById('sideRoleSel');
    if (sideRole) sideRole.addEventListener('change', (e) => switchRole(e.target.value));

    document.getElementById('refresh').addEventListener('click', async function () {
      this.classList.add('spin');
      const res = await Store.syncFromCloud();
      this.classList.remove('spin');
      Utils.toast(res && res.ok ? 'ซิงค์ข้อมูลล่าสุดจาก Google Sheets เรียบร้อยแล้ว' : 'อัปเดตหน้าจอเรียบร้อยแล้ว');
      App.reloadCurrent();
    });
    document.getElementById('themebtn').addEventListener('click', () => ViewsSettings.openThemeModal());

    // Profile menu
    const prof = document.getElementById('prof');
    const profBtn = document.getElementById('profBtn');
    const profMenu = document.getElementById('profMenu');
    profBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = profMenu.style.display !== 'block';
      profMenu.style.display = open ? 'block' : 'none';
      prof.classList.toggle('open', open);
      profBtn.setAttribute('aria-expanded', String(open));
    });
    document.addEventListener('click', () => {
      if (profMenu) {
        profMenu.style.display = 'none';
        prof.classList.remove('open');
        profBtn.setAttribute('aria-expanded', 'false');
      }
    });
    profMenu.querySelectorAll('button[data-go]').forEach((b) => b.addEventListener('click', () => App.go(b.dataset.go)));
    profMenu.querySelectorAll('button[data-switch-role]').forEach((b) => b.addEventListener('click', () => switchRole(b.dataset.switchRole)));
    document.getElementById('pmTheme').addEventListener('click', () => ViewsSettings.openThemeModal());
    document.getElementById('pmOut').addEventListener('click', () => {
      Store.clearSession();
      renderLogin();
    });

    return document.getElementById('content');
  }

  function heroArtSvg() {
    return `<svg viewBox="0 0 300 220" role="img" aria-label="ภาพประกอบงานวิชาการ เอกสาร และ Google Drive">
      <defs>
        <linearGradient id="hgPaper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E9EEF3"/></linearGradient>
        <linearGradient id="hgCal" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6FB3E8"/><stop offset="1" stop-color="#2F7FC4"/></linearGradient>
        <linearGradient id="hgCup" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F3D27A"/><stop offset="1" stop-color="#C08A14"/></linearGradient>
        <linearGradient id="hgFold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F7A072"/><stop offset="1" stop-color="#E8743B"/></linearGradient>
        <linearGradient id="hgMint" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7EDCBD"/><stop offset="1" stop-color="#1E9476"/></linearGradient>
        <filter id="hgSh" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="7" stdDeviation="7" flood-color="#0B1E1A" flood-opacity=".3"/></filter>
      </defs>
      <ellipse cx="152" cy="196" rx="104" ry="13" fill="#000" opacity=".12"/>
      <g class="fl2" filter="url(#hgSh)">
        <rect x="28" y="96" width="92" height="74" rx="13" fill="url(#hgFold)"/>
        <path d="M28 109h92v-7a13 13 0 0 0-13-13H71l-9-9H41a13 13 0 0 0-13 13z" fill="#FFBE93"/>
      </g>
      <g class="fl" filter="url(#hgSh)">
        <rect x="86" y="42" width="108" height="130" rx="14" fill="url(#hgPaper)"/>
        <rect x="102" y="64" width="76" height="9" rx="4.5" fill="#C9D4DC"/>
        <rect x="102" y="84" width="60" height="8" rx="4" fill="#DCE4EA"/>
        <rect x="102" y="102" width="70" height="8" rx="4" fill="#DCE4EA"/>
        <rect x="102" y="120" width="48" height="8" rx="4" fill="#DCE4EA"/>
        <circle cx="166" cy="146" r="17" fill="url(#hgMint)"/>
        <path d="M158.5 146.5l5 5 10-10.5" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
      </g>
      <g class="fl3" filter="url(#hgSh)">
        <rect x="176" y="86" width="82" height="80" rx="13" fill="url(#hgCal)"/>
        <rect x="176" y="86" width="82" height="23" rx="13" fill="#1F6AAA"/>
        <rect x="176" y="100" width="82" height="9" fill="#1F6AAA"/>
        <circle cx="196" cy="83" r="5.5" fill="#D8E9F7"/><circle cx="238" cy="83" r="5.5" fill="#D8E9F7"/>
        <g fill="#FFFFFF" opacity=".92">
          <rect x="188" y="120" width="13" height="11" rx="3"/><rect x="208" y="120" width="13" height="11" rx="3"/><rect x="228" y="120" width="13" height="11" rx="3"/>
          <rect x="188" y="139" width="13" height="11" rx="3"/><rect x="208" y="139" width="13" height="11" rx="3" fill="#FFD9A8"/><rect x="228" y="139" width="13" height="11" rx="3"/>
        </g>
      </g>
      <g class="fl2" filter="url(#hgSh)">
        <path d="M46 36h40v16a20 20 0 0 1-40 0z" fill="url(#hgCup)"/>
        <path d="M46 40H38a9 9 0 0 0 9 9zM86 40h8a9 9 0 0 1-9 9z" fill="#E8BC55"/>
        <rect x="60" y="70" width="12" height="12" rx="3" fill="#C08A14"/>
        <rect x="50" y="80" width="32" height="8" rx="4" fill="#E8BC55"/>
      </g>
    </svg>`;
  }

  /**
   * แดชบอร์ดกลุ่มบริหารงานวิชาการ
   */
  function renderDash() {
    const db = Store.loadDB();
    const user = Store.getCurrentUser(db);
    const activeRole = Store.getActiveRole(db);
    const isExec = Store.isExecutive(user);
    const el = renderShell('dash', isExec ? 'แดชบอร์ดผู้บริหาร' : 'แดชบอร์ดวิชาการ');
    const termInfo = Store.getTermInfo(db);
    const tabs = Store.getEnabledTabs(db);
    const termSubs = db.submissions.filter((s) => s.term === db.term);
    const mySubs = termSubs.filter((s) => s.userId === user.id);
    const teacherCount = Store.getTeachersOnly(db).length;

    const myDoneTabs = new Set(mySubs.map((s) => s.tabId));
    const tabPct = tabs.length ? Math.round((myDoneTabs.size / tabs.length) * 100) : 0;
    const syncedCount = termSubs.filter((s) => s.driveStatus === 'synced').length;
    const approvedMy = mySubs.filter((s) => s.status === 'approved').length;
    const approvedAll = termSubs.filter((s) => s.status === 'approved').length;
    const revisionMy = mySubs.filter((s) => s.status === 'revision').length;

    // งานรอตรวจสำหรับบทบาทผู้ตรวจ/ผู้บริหาร
    let reviewQueueCount = 0;
    if (activeRole === 'head_subject') {
      reviewQueueCount = termSubs.filter((s) => s.subjectGroup === user.subjectGroup && s.status === 'submitted').length;
    } else if (activeRole === 'head_academic') {
      reviewQueueCount = termSubs.filter((s) => s.status === 'subject_passed' || s.status === 'submitted').length;
    } else if (activeRole === 'deputy') {
      reviewQueueCount = termSubs.filter((s) => s.status === 'academic_passed').length;
    } else if (activeRole === 'director') {
      reviewQueueCount = termSubs.filter((s) => s.status === 'deputy_passed').length;
    }

    // สร้างรายการ Todo
    const todos = [];
    if (reviewQueueCount > 0) {
      todos.push(`
        <li class="tone-warn">
          <i class="fa-solid fa-stamp"></i>
          <div><b>มีเอกสารรอการตรวจ/อนุมัติ ${reviewQueueCount} รายการ (${esc(roleInfo(activeRole).label)})</b><span>ตรวจสอบไฟล์จาก Google Drive และลงความเห็นได้ทันที</span></div>
          <button class="btn ghost sm" onclick="go('review_queue')">ไปหน้าตรวจงาน</button>
        </li>`);
    }
    if (!isExec) {
      if (revisionMy > 0) {
        todos.push(`
          <li class="tone-late">
            <i class="fa-solid fa-rotate-left"></i>
            <div><b>มีเอกสารที่ถูกส่งกลับแก้ไข ${revisionMy} รายการ</b><span>กรุณาอ่านข้อเสนอแนะและอัปโหลดฉบับแก้ไขใหม่</span></div>
            <button class="btn ghost sm" onclick="go('tasks')">ดูรายละเอียด</button>
          </li>`);
      }
      const overdueTabs = tabs.filter((t) => !myDoneTabs.has(t.id) && t.dueDate && daysDiffFromToday(t.dueDate) > 0);
      if (overdueTabs.length) {
        todos.push(`
          <li class="tone-late">
            <i class="fa-solid fa-triangle-exclamation"></i>
            <div><b>หัวข้อวิชาการที่เลยกำหนดส่ง ${overdueTabs.length} หัวข้อ</b><span>${esc(overdueTabs[0].title)} (กำหนด ${thaiDateFull(overdueTabs[0].dueDate)})</span></div>
            <button class="btn ghost sm" onclick="go('tab',{id:'${esc(overdueTabs[0].id)}'})">ส่งเอกสาร</button>
          </li>`);
      }
    }
    if (!DriveService.isConfigured(db) && Store.hasRole(user, 'admin')) {
      todos.push(`
        <li class="tone-info">
          <i class="fa-brands fa-google-drive"></i>
          <div><b>ยังไม่ได้ผูก Google Drive Folder ID และ Web App URL</b><span>ตั้งค่าครั้งเดียวเพื่อให้ทุกการส่งเอกสารบันทึกไฟล์ลง Google Drive อัตโนมัติ</span></div>
          <button class="btn ghost sm" onclick="go('settings',{sub:'drive'})">ตั้งค่า Drive</button>
        </li>`);
    }

    // กราฟโดนัทสรุปสถานะเอกสารทั้งโรงเรียน (หรือของฉันถ้าเป็นครู)
    const scopeSubs = activeRole === 'teacher' ? mySubs : (activeRole === 'head_subject' ? termSubs.filter((s) => s.subjectGroup === user.subjectGroup) : termSubs);
    const stBuckets = [
      { label: 'อนุมัติแล้ว',       color: 'var(--c-ok)',   cnt: scopeSubs.filter((s) => s.status === 'approved').length },
      { label: 'อยู่ระหว่างตรวจ',   color: 'var(--c-warn)', cnt: scopeSubs.filter((s) => ['subject_passed', 'academic_passed', 'deputy_passed'].includes(s.status)).length },
      { label: 'ส่งแล้ว / รอตรวจ',  color: 'var(--c-info)', cnt: scopeSubs.filter((s) => s.status === 'submitted').length },
      { label: 'ส่งกลับแก้ไข',      color: 'var(--c-plum)', cnt: scopeSubs.filter((s) => s.status === 'revision').length }
    ];
    const totScope = scopeSubs.length;
    const C = 2 * Math.PI * 54;
    let offset = 0;
    const arcs = stBuckets.map((b) => {
      if (!totScope || !b.cnt) return '';
      const dash = (b.cnt / totScope) * C;
      const seg = `<circle class="darc" cx="70" cy="70" r="54" fill="none" stroke="${b.color}" stroke-width="23" stroke-dasharray="${dash.toFixed(2)} ${(C - dash).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 70 70)"></circle>`;
      offset += dash;
      return seg;
    }).join('');

    const quickTabs = tabs.slice(0, 5);
    const toneClasses = ['q-sky', 'q-mint', 'q-gold', 'q-rose', 'q-peach'];

    el.innerHTML = `
      <section class="hero">
        <canvas class="tech-bg-canvas" id="dashTechCanvas"></canvas>
        <div class="hero-txt">
          <div class="hero-crest-row">
            <span class="hero-mini-crest"><img src="${esc(db.school.crestUrl)}" alt="ตราโรงเรียน" onerror="this.style.display='none'"></span>
            <div>
              <p class="h-hi" style="margin:0">${greeting()} · ใช้งานในฐานะ <b>${esc(roleInfo(activeRole).label)}</b></p>
              <div style="font-size:13.5px;opacity:.88">${esc(db.school.department)} · ${esc(db.school.name)}</div>
            </div>
          </div>
          <h2>${esc(user.name)}</h2>
          <p class="h-sub">${esc(user.position)} · กลุ่มสาระฯ ${esc(user.subjectGroup)}</p>
          <div class="hero-chips">
            <span class="h-chip"><i class="fa-solid fa-calendar-day"></i>${esc(todayChip())}</span>
            <span class="h-chip"><i class="fa-solid fa-graduation-cap"></i>${esc(termInfo.short)}</span>
            <span class="h-chip"><i class="fa-brands fa-google-drive"></i>${DriveService.isConfigured(db) ? 'Google Drive พร้อมใช้งาน' : 'Drive: รอตั้งค่าปลายทาง'}</span>
          </div>
        </div>
        <div class="hero-art">${heroArtSvg()}</div>
      </section>

      <div class="quickrow">
        ${quickTabs.map((t, i) => `
          <button class="quick ${toneClasses[i % toneClasses.length]}" onclick="go('tab',{id:'${esc(t.id)}'})">
            <i class="fa-solid ${esc(t.icon || 'fa-folder-open')}"></i><span>${esc(t.title)}</span>
          </button>
        `).join('')}
      </div>

      ${todos.length ? `
        <div class="card">
          <h2>งานวิชาการที่ต้องดำเนินการ <span class="cbadge">${todos.length}</span></h2>
          <p class="sub">แจ้งเตือนรายการค้างส่ง เอกสารรอตรวจ และการเชื่อมต่อระบบ</p>
          <ul class="todo">${todos.join('')}</ul>
        </div>
      ` : ''}

      <div class="stat-row">
        ${isExec ? `
          <div class="stat t-warn">
            <span class="si"><i class="fa-solid fa-stamp"></i></span>
            <div class="k">รอ${esc(roleInfo(activeRole).short)}พิจารณา</div>
            <div class="v">${reviewQueueCount}</div>
            <div class="m">เอกสารวิชาการที่รอลงความเห็น/ลงนาม</div>
          </div>
          <div class="stat t-blue">
            <span class="si"><i class="fa-solid fa-file-lines"></i></span>
            <div class="k">เอกสารวิชาการทั้งโรงเรียน</div>
            <div class="v">${termSubs.length}</div>
            <div class="m">อนุมัติครบแล้ว ${approvedAll} ฉบับ</div>
          </div>
        ` : `
          <div class="stat t-teal">
            <span class="si"><i class="fa-solid fa-folder-tree"></i></span>
            <div class="k">ความครบถ้วนของฉัน</div>
            <div class="v">${myDoneTabs.size}<span style="font-size:17px;color:var(--ink-3)"> / ${tabs.length}</span></div>
            <div class="m">หัวข้อที่ส่งแล้วในภาคเรียน ${esc(db.term)}</div>
            <div class="sp"><i style="width:${tabPct}%"></i></div>
            <div class="spl"><span>ส่งเอกสารแล้ว</span><span>${tabPct}%</span></div>
          </div>
          <div class="stat t-blue">
            <span class="si"><i class="fa-solid fa-file-arrow-up"></i></span>
            <div class="k">เอกสารของฉันทั้งหมด</div>
            <div class="v">${mySubs.length}</div>
            <div class="m">อนุมัติแล้ว ${approvedMy} ฉบับ</div>
          </div>
        `}
        <div class="stat t-ok">
          <span class="si"><i class="fa-brands fa-google-drive"></i></span>
          <div class="k">ไฟล์ใน Google Drive</div>
          <div class="v">${syncedCount}<span style="font-size:17px;color:var(--ink-3)"> / ${termSubs.length}</span></div>
          <div class="m">${DriveService.isConfigured(db) ? 'ซิงค์อัตโนมัติทุกการส่งไฟล์' : 'รอแอดมินผูก Folder ID'}</div>
        </div>
        <div class="stat t-gold">
          <span class="si"><i class="fa-solid fa-users"></i></span>
          <div class="k">ครูผู้สอนในระบบ</div>
          <div class="v">${teacherCount}</div>
          <div class="m">เอกสารส่งรวมทั้งโรงเรียน ${termSubs.length} ฉบับ</div>
        </div>
      </div>

      <div style="height:16px"></div>

      <div class="row c2">
        <div class="card">
          <h2>สัดส่วนสถานะเอกสารวิชาการ</h2>
          <p class="sub">${activeRole === 'teacher' ? 'เฉพาะเอกสารที่ฉันส่ง' : activeRole === 'head_subject' ? 'กลุ่มสาระฯ ' + esc(user.subjectGroup) : 'ภาพรวมทั้งโรงเรียน'} · ภาคเรียน ${esc(db.term)}</p>
          <div class="donutwrap">
            <svg viewBox="0 0 140 140" class="donut" role="img" aria-label="สถานะเอกสารวิชาการ">
              <circle cx="70" cy="70" r="54" fill="none" stroke="var(--line-2)" stroke-width="23"></circle>
              ${arcs}
              <text x="70" y="68" text-anchor="middle" class="d-big">${totScope}</text>
              <text x="70" y="90" text-anchor="middle" class="d-sub">ฉบับทั้งหมด</text>
            </svg>
            <ul class="dlegend">
              ${stBuckets.map((b) => `
                <li>
                  <i style="background:${b.color}"></i>
                  <span>${b.label}</span>
                  <b>${b.cnt} ฉบับ</b>
                  <em>${totScope ? Math.round((b.cnt / totScope) * 100) : 0}%</em>
                </li>
              `).join('')}
            </ul>
          </div>
        </div>

        <div class="card">
          <h2>เอกสารที่ส่งล่าสุด</h2>
          <p class="sub">กดที่ชื่อเรื่องหรือปุ่ม "เปิดอ่าน" เพื่อเปิดดูเอกสารได้ทันที</p>
          ${scopeSubs.length ? `
            <div class="tablewrap">
              <table class="tb">
                <thead><tr><th>หัวข้อ / เอกสาร</th><th>สถานะ</th><th>เปิดอ่าน</th></tr></thead>
                <tbody>
                  ${scopeSubs.slice().reverse().slice(0, 5).map((s) => `
                    <tr>
                      <td>
                        <a class="lnk" href="javascript:void(0)" onclick="App.openDocumentReader('${esc(s.id)}')"><b>${esc(s.title)}</b></a>
                        <div style="font-size:12.5px;color:var(--ink-3)">${esc(s.userName)} · ${esc(s.tabTitle)}</div>
                      </td>
                      <td>${statusBadge(s.status)}<div style="margin-top:4px">${driveBadge(s)}</div></td>
                      <td style="white-space:nowrap">
                        <button class="btn ghost sm" onclick="App.openDocumentReader('${esc(s.id)}')"><i class="fa-solid fa-book-open-reader"></i>เปิดอ่าน</button>
                        ${Store.hasRole(user, 'admin') ? `<button class="btn danger sm" data-dash-del="${esc(s.id)}" title="ลบรายการ (ไม่แจ้งผู้ส่ง)" aria-label="ลบรายการ"><i class="fa-solid fa-minus"></i>ลบ</button>` : ''}
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : `<div class="empty"><b>ยังไม่มีเอกสารที่ส่ง</b>เลือกหัวข้อวิชาการจากแถบเมนูด้านซ้ายเพื่ออัปโหลดเอกสารฉบับแรก</div>`}
        </div>
      </div>
    `;
    el.querySelectorAll('[data-dash-del]').forEach((b) => b.addEventListener('click', async () => {
      const target = scopeSubs.find((x) => x.id === b.dataset.dashDel);
      const title = target ? target.title : 'รายการนี้';
      if (!confirm(`ยืนยันการลบเอกสาร "${title}" และลบไฟล์งานออกจาก Google Drive ใช่หรือไม่?\n(ระบบจะลบข้อมูลและไฟล์งานออกทันทีโดยไม่แจ้งเตือนผู้ส่ง)`)) return;
      b.disabled = true;
      await Store.mutate('deleteSubmission', { id: b.dataset.dashDel, driveFileId: (target && target.driveFileId) || '', deleteDriveFile: true });
      Utils.toast('ลบรายการและไฟล์งานเรียบร้อยแล้ว (ไม่ได้แจ้งเตือนผู้ส่ง)');
      renderDash();
    }));
    Utils.startTechBgAnimation(document.getElementById('dashTechCanvas'), { count: 24, speed: 0.32, linkDist: 120 });
  }

  /**
   * หน้ากำหนดส่งงานวิชาการทั้งหมด (ดึงอัตโนมัติจากแท็บที่เปิดใช้งาน)
   */
  function renderTasks() {
    const el = renderShell('tasks', 'กำหนดส่งงานวิชาการ');
    const db = Store.loadDB();
    const user = Store.getCurrentUser(db);
    const tabs = Store.getEnabledTabs(db);
    const mySubs = db.submissions.filter((s) => s.term === db.term && s.userId === user.id);

    el.innerHTML = `
      <div class="card">
        <h2>กำหนดส่งเอกสารวิชาการ ภาคเรียน ${esc(db.term)}</h2>
        <p class="sub">รายการหัวข้อทั้งหมดที่แอดมินเปิดใช้งานในระบบ · ทุกการส่งไฟล์จะถูกจัดเก็บลง Google Drive ตามโฟลเดอร์ที่ตั้งค่าไว้</p>
        <div class="tablewrap">
          <table class="tb">
            <thead><tr><th>หัวข้อเอกสารวิชาการ</th><th>โฟลเดอร์ Google Drive</th><th>กำหนดส่ง</th><th>สถานะของฉัน</th><th></th></tr></thead>
            <tbody>
              ${tabs.map((t) => {
                const subs = mySubs.filter((s) => s.tabId === t.id);
                const late = t.dueDate ? daysDiffFromToday(t.dueDate) : 0;
                let stHtml = subs.length
                  ? statusBadge(subs[subs.length - 1].status)
                  : (t.dueDate && late > 0 ? `<span class="tag rej">เลยกำหนด ${late} วัน</span>` : `<span class="tag neu">ยังไม่ส่ง</span>`);
                return `
                  <tr>
                    <td>
                      <b><i class="fa-solid ${esc(t.icon || 'fa-folder')}" style="margin-right:6px;color:var(--brand)"></i>${esc(t.title)}</b>
                      <div style="font-size:12.5px;color:var(--ink-3)">${esc(t.group)}</div>
                    </td>
                    <td style="font-size:12.5px;color:var(--ink-2)"><code>${esc(DriveService.buildFolderPath(db, t, user.subjectGroup))}</code></td>
                    <td style="white-space:nowrap">${t.dueDate ? thaiDateFull(t.dueDate) : 'ไม่กำหนด'}</td>
                    <td>${stHtml}</td>
                    <td style="white-space:nowrap">
                      <button class="btn ${subs.length ? 'ghost' : ''} sm" onclick="go('tab',{id:'${esc(t.id)}'})">
                        ${subs.length ? 'ดู / ส่งเพิ่ม (' + subs.length + ')' : 'ส่งเอกสาร'}
                      </button>
                    </td>
                  </tr>`;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /**
   * หน้าปฏิทินวิชาการ (ฝังเว็บแอปปฏิทินวิชาการภายในหน้าเว็บแอปด้วย iframe)
   */
  function renderCalendar() {
    const db = Store.loadDB();
    const rawUrl = (db.school && db.school.calendarUrl) || APP_CONFIG.school.calendarUrl || '';
    const calUrl = String(rawUrl).replace(/[?&]authuser=\d+/gi, '').trim();
    const el = renderShell('calendar', 'ปฏิทินวิชาการ');

    if (!calUrl) {
      el.innerHTML = `<div class="card"><div class="empty"><b>ยังไม่ได้ตั้งค่าลิงก์ปฏิทินวิชาการ</b>กรุณาระบุ <code>calendarUrl</code> ใน <code>js/config.js</code></div></div>`;
      return;
    }

    el.innerHTML = `
      <div class="card" style="padding:14px 16px">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px">
          <div>
            <h2 style="margin:0;display:flex;align-items:center;gap:8px">
              <i class="fa-solid fa-calendar-days" style="color:var(--brand)"></i>ปฏิทินวิชาการ ${esc(db.school.name)}
            </h2>
            <p class="sub" style="margin:2px 0 0">แสดงผลแบบฝังภายในระบบ · หากหน้าปฏิทินไม่แสดงสามารถกดปุ่ม “เปิดในแท็บใหม่” ได้</p>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap">
            <button type="button" class="btn ghost sm" id="btnReloadCal"><i class="fa-solid fa-rotate"></i>รีโหลดปฏิทิน</button>
            <a class="btn sm" href="${esc(calUrl)}" target="_blank" rel="noopener"><i class="fa-solid fa-up-right-from-square"></i>เปิดในแท็บใหม่</a>
          </div>
        </div>

        <div style="position:relative;width:100%;height:calc(100vh - 235px);min-height:620px;border:1px solid var(--line);border-radius:var(--r-md,12px);overflow:hidden;background:#fff">
          <div id="calLoading" style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;background:rgba(255,255,255,.94);color:var(--ink-3);font-size:15px;z-index:2">
            <i class="fa-solid fa-spinner fa-spin" style="font-size:26px;color:var(--brand)"></i>
            <span>กำลังโหลดระบบปฏิทินวิชาการ...</span>
          </div>
          <iframe
            id="calIframe"
            src="${esc(calUrl)}"
            title="ระบบปฏิทินวิชาการ โรงเรียนสุรศักดิ์วิทยาคม"
            style="width:100%;height:100%;border:0;display:block;background:#fff"
            allow="fullscreen; clipboard-read; clipboard-write"
            loading="eager"
          ></iframe>
        </div>
      </div>
    `;

    const iframe = document.getElementById('calIframe');
    const loader = document.getElementById('calLoading');
    const reloadBtn = document.getElementById('btnReloadCal');

    function hideLoader() {
      if (loader) loader.style.display = 'none';
    }
    if (iframe) {
      iframe.addEventListener('load', hideLoader);
      setTimeout(hideLoader, 12000);
    }
    if (reloadBtn && iframe) {
      reloadBtn.addEventListener('click', () => {
        if (loader) loader.style.display = 'flex';
        iframe.src = calUrl;
      });
    }
  }

  return { roleInfo, statusBadge, driveBadge, footerHtml, renderLogin, refreshLoginFromStore, renderShell, renderDash, renderTasks, renderCalendar };
})();
