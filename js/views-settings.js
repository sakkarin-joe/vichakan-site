/**
 * ============================================================================
 * js/views-settings.js — แท็บตั้งค่าระบบ (เฉพาะแอดมิน):
 *   1. ข้อมูลเว็บแอป (แก้ไขชื่อโรงเรียน กลุ่มงาน โลโก้ Footer ผู้บริหาร Export/Import)
 *   2. จัดการแท็บเมนู (เพิ่ม-ลบ-แก้ไข-เรียงลำดับแท็บวิชาการแบบทันที)
 *   3. ตั้งค่า Google Drive (Folder ID, Web App URL, โฟลเดอร์ย่อยอัตโนมัติ, ทดสอบ & ซิงค์)
 *   4. ผู้ใช้งานและกำหนดสิทธิ์ (RBAC: ทุกคนเป็นครู + แอดมินกำหนดสิทธิ์เพิ่มเติมให้แต่ละคน)
 * พร้อมหน้าข้อมูลส่วนตัว (profile), ตกแต่งหน้าตา (look) และหน้าต่างธีมสี
 * ============================================================================
 */
window.ViewsSettings = (function () {
  const { esc, uid } = Utils;

  function renderSettings(params) {
    const db = Store.loadDB();
    const user = Store.getCurrentUser(db);
    if (!Store.hasRole(user, 'admin')) {
      const el = ViewsCore.renderShell('dash', 'จำกัดสิทธิ์เฉพาะผู้ดูแลระบบ');
      el.innerHTML = `<div class="card"><div class="empty"><b>หน้าตั้งค่าระบบสงวนสิทธิ์เฉพาะผู้ดูแลระบบ (แอดมิน) เท่านั้น</b>กรุณาติดต่อผู้ดูแลระบบกลุ่มบริหารงานวิชาการ</div></div>`;
      return;
    }

    const activeSub = (params && params.sub) || 'tabs';
    const el = ViewsCore.renderShell('settings', 'ตั้งค่าระบบกลุ่มบริหารงานวิชาการ');

    el.innerHTML = `
      <div class="card">
        <h2>ตั้งค่าระบบกลุ่มบริหารงานวิชาการ (ผู้ดูแลระบบ)</h2>
        <p class="sub">ปรับแต่งแท็บเมนู เปลี่ยนข้อมูลบนเว็บแอป ผูกโฟลเดอร์ Google Drive และกำหนดสิทธิ์ผู้ใช้งานทุกคนได้ที่นี่</p>
        <div class="subtabs" id="setSubtabs">
          <button class="subtab ${activeSub === 'tabs' ? 'on' : ''}" data-sub="tabs"><i class="fa-solid fa-folder-plus"></i>เพิ่ม-ลบแท็บเมนู (${db.tabs.length})</button>
          <button class="subtab ${activeSub === 'site' ? 'on' : ''}" data-sub="site"><i class="fa-solid fa-school"></i>ข้อมูลเว็บและปีการศึกษา</button>
          <button class="subtab ${activeSub === 'drive' ? 'on' : ''}" data-sub="drive"><i class="fa-brands fa-google-drive"></i>Google Drive และอีเมลแจ้งเตือน</button>
          <button class="subtab ${activeSub === 'users' ? 'on' : ''}" data-sub="users"><i class="fa-solid fa-user-shield"></i>ผู้ใช้งานและกำหนดสิทธิ์ (${db.users.length})</button>
        </div>
        <div id="setBody"></div>
      </div>
    `;

    document.getElementById('setSubtabs').addEventListener('click', (e) => {
      const b = e.target.closest('.subtab');
      if (b) renderSettings({ sub: b.dataset.sub });
    });

    const body = document.getElementById('setBody');
    if (activeSub === 'tabs') renderTabsManager(body, db);
    else if (activeSub === 'site') renderSiteInfoEditor(body, db);
    else if (activeSub === 'drive') renderDriveSettings(body, db);
    else if (activeSub === 'users') renderUsersRbacManager(body, db);
  }

  /* ---------- Subtab 1: เพิ่ม-ลบ-แก้ไขแท็บเมนู ---------- */
  function renderTabsManager(box, db) {
    box.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
        <div>
          <b style="font-size:16px">จัดการแท็บหัวข้อส่งเอกสารวิชาการ</b>
          <div class="hint">ทุกแท็บที่เพิ่มจะปรากฏบนแถบเมนูด้านซ้ายทันที และผูกการอัปโหลดไฟล์เข้า Google Drive อัตโนมัติ</div>
        </div>
        <button class="btn sm" id="btnAddTab"><i class="fa-solid fa-plus"></i>เพิ่มแท็บใหม่</button>
      </div>

      <div class="tablewrap">
        <table class="tb">
          <thead><tr><th>ชื่อแท็บ / หมวดหมู่</th><th>โฟลเดอร์ Drive ปลายทาง</th><th>กำหนดส่ง</th><th>สถานะ</th><th>จัดการ</th></tr></thead>
          <tbody>
            ${db.tabs.map((t, idx) => `
              <tr>
                <td>
                  <b><i class="fa-solid ${esc(t.icon || 'fa-folder')}" style="margin-right:7px;color:var(--brand)"></i>${esc(t.title)}</b>
                  <div style="font-size:12.5px;color:var(--ink-3)">หมวด: ${esc(t.group)} · ไฟล์: ${esc(t.acceptTypes || 'ทั้งหมด')}</div>
                </td>
                <td style="font-size:12.5px">
                  <div><code>${esc(t.driveSubfolder || t.title)}</code></div>
                  ${t.driveFolderId ? `<div style="color:var(--ok)">Folder ID เฉพาะ: ${esc(t.driveFolderId.slice(0, 14))}...</div>` : '<div style="color:var(--ink-3)">ใช้โฟลเดอร์หลักของระบบ</div>'}
                </td>
                <td style="white-space:nowrap">${t.dueDate ? Utils.thaiDateShort(t.dueDate) : '-'}</td>
                <td>${t.enabled !== false ? '<span class="tag app">เปิดใช้งาน</span>' : '<span class="tag neu">ซ่อนไว้</span>'}</td>
                <td style="white-space:nowrap">
                  <button class="btn ghost sm" data-mv-up="${idx}" ${idx === 0 ? 'disabled' : ''} title="เลื่อนขึ้น"><i class="fa-solid fa-arrow-up"></i></button>
                  <button class="btn ghost sm" data-mv-dn="${idx}" ${idx === db.tabs.length - 1 ? 'disabled' : ''} title="เลื่อนลง"><i class="fa-solid fa-arrow-down"></i></button>
                  <button class="btn ghost sm" data-edit-tab="${esc(t.id)}">แก้ไข</button>
                  <button class="btn ghost sm" data-del-tab="${esc(t.id)}" title="ลบแท็บ"><i class="fa-solid fa-trash"></i></button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    function openTabFormModal(tabObj) {
      const isEdit = !!tabObj;
      const t = tabObj || {
        id: uid('tab'),
        group: 'งานหลักสูตรและการจัดการเรียนรู้',
        title: '',
        icon: 'fa-book-open',
        tone: 'sky',
        description: '',
        driveSubfolder: '',
        driveFolderId: '',
        acceptTypes: '.pdf,.doc,.docx',
        dueDate: '',
        requireApproval: true,
        enabled: true
      };

      Utils.openModal(`
        <h2 style="margin:0 0 8px">${isEdit ? 'แก้ไขแท็บเมนู' : 'เพิ่มแท็บหัวข้อวิชาการใหม่'}</h2>
        <form id="tabModalForm">
          <div class="row c2">
            <label class="fld"><span class="lb">ชื่อแท็บ (แสดงบนเมนูด้านซ้าย)</span>
              <input class="inp" name="title" value="${esc(t.title)}" required placeholder="เช่น รายงานโครงงานนักเรียน">
            </label>
            <label class="fld"><span class="lb">หมวดหมู่ในแถบเมนู</span>
              <input class="inp" name="group" value="${esc(t.group)}" required list="tabGroupList" placeholder="เช่น งานหลักสูตรและการจัดการเรียนรู้">
              <datalist id="tabGroupList">
                <option value="งานหลักสูตรและการจัดการเรียนรู้">
                <option value="งานวัดผลและประเมินผล">
                <option value="งานวิจัยและนิเทศการสอน">
                <option value="งานกิจกรรมพัฒนาผู้เรียน">
              </datalist>
            </label>
          </div>

          <label class="fld"><span class="lb">คำอธิบายหัวข้อ</span>
            <textarea class="inp" name="description" style="min-height:68px" placeholder="คำแนะนำสำหรับครูในการส่งเอกสารหัวข้อนี้">${esc(t.description || '')}</textarea>
          </label>

          <div class="row c3">
            <label class="fld"><span class="lb">ไอคอน</span>
              <select class="inp" name="icon">
                ${APP_CONFIG.iconChoices.map((ic) => `<option value="${ic}" ${ic === t.icon ? 'selected' : ''}>${ic.replace('fa-', '')}</option>`).join('')}
              </select>
            </label>
            <label class="fld"><span class="lb">โทนสีไอคอน</span>
              <select class="inp" name="tone">
                ${APP_CONFIG.toneChoices.map((c) => `<option value="${c.id}" ${c.id === t.tone ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}
              </select>
            </label>
            <label class="fld"><span class="lb">กำหนดส่ง (ถ้ามี)</span>
              <input class="inp" type="date" name="dueDate" value="${esc(t.dueDate || '')}">
            </label>
          </div>

          <div class="row c2">
            <label class="fld"><span class="lb">ชื่อโฟลเดอร์ย่อยใน Google Drive</span>
              <input class="inp" name="driveSubfolder" value="${esc(t.driveSubfolder || '')}" placeholder="ถ้าเว้นว่างจะใช้ชื่อแท็บอัตโนมัติ">
            </label>
            <label class="fld"><span class="lb">Google Drive Folder ID เฉพาะแท็บนี้ (ถ้าต้องการแยกโฟลเดอร์)</span>
              <input class="inp" name="driveFolderId" value="${esc(t.driveFolderId || '')}" placeholder="วาง URL หรือ Folder ID (เว้นว่างเพื่อใช้โฟลเดอร์หลัก)">
            </label>
          </div>

          <div class="row c2">
            <label class="fld"><span class="lb">นามสกุลไฟล์ที่รับ</span>
              <input class="inp" name="acceptTypes" value="${esc(t.acceptTypes || '.pdf,.doc,.docx')}" placeholder=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.png">
            </label>
            <label class="fld"><span class="lb">ตัวเลือกการทำงาน</span>
              <div class="perm-grid" style="margin-top:6px">
                <label class="perm-chip"><input type="checkbox" name="enabled" ${t.enabled !== false ? 'checked' : ''}>แสดงบนเมนู</label>
                <label class="perm-chip"><input type="checkbox" name="requireApproval" ${t.requireApproval !== false ? 'checked' : ''}>ผ่านขั้นตอนตรวจอนุมัติ</label>
              </div>
            </label>
          </div>

          <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px">
            <button type="button" class="btn ghost sm" onclick="Utils.closeModal()">ยกเลิก</button>
            <button type="submit" class="btn sm"><i class="fa-solid fa-floppy-disk"></i>${isEdit ? 'บันทึกการแก้ไข' : 'เพิ่มแท็บลงเมนู'}</button>
          </div>
        </form>
      `);

      document.getElementById('tabModalForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const f = e.target;
        const cur = Store.loadDB();
        const updated = {
          id: t.id,
          group: f.group.value.trim(),
          title: f.title.value.trim(),
          icon: f.icon.value,
          tone: f.tone.value,
          description: f.description.value.trim(),
          driveSubfolder: f.driveSubfolder.value.trim() || f.title.value.trim(),
          driveFolderId: DriveService.extractFolderId(f.driveFolderId.value),
          acceptTypes: f.acceptTypes.value.trim(),
          dueDate: f.dueDate.value,
          requireApproval: f.requireApproval.checked,
          enabled: f.enabled.checked
        };
        if (isEdit) {
          const i = cur.tabs.findIndex((x) => x.id === t.id);
          if (i >= 0) cur.tabs[i] = updated;
        } else {
          cur.tabs.push(updated);
        }
        Store.mutate('saveTabs', { tabs: cur.tabs });
        Utils.closeModal();
        Utils.okPop();
        Utils.toast(isEdit ? 'อัปเดตแท็บเรียบร้อยแล้ว' : 'เพิ่มแท็บใหม่ลงแถบเมนูแล้ว');
        renderSettings({ sub: 'tabs' });
      });
    }

    document.getElementById('btnAddTab').addEventListener('click', () => openTabFormModal(null));
    box.querySelectorAll('[data-edit-tab]').forEach((b) => b.addEventListener('click', () => {
      const target = db.tabs.find((x) => x.id === b.dataset.editTab);
      if (target) openTabFormModal(target);
    }));
    box.querySelectorAll('[data-del-tab]').forEach((b) => b.addEventListener('click', () => {
      const target = db.tabs.find((x) => x.id === b.dataset.delTab);
      if (!target || !confirm(`ต้องการลบแท็บ "${target.title}" ออกจากแถบเมนูใช่หรือไม่?`)) return;
      const cur = Store.loadDB();
      const nextTabs = cur.tabs.filter((x) => x.id !== b.dataset.delTab);
      Store.mutate('saveTabs', { tabs: nextTabs });
      Utils.toast('ลบแท็บออกจากระบบเรียบร้อยแล้ว');
      renderSettings({ sub: 'tabs' });
    }));
    box.querySelectorAll('[data-mv-up]').forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.mvUp);
      if (i <= 0) return;
      const cur = Store.loadDB();
      [cur.tabs[i - 1], cur.tabs[i]] = [cur.tabs[i], cur.tabs[i - 1]];
      Store.mutate('saveTabs', { tabs: cur.tabs });
      renderSettings({ sub: 'tabs' });
    }));
    box.querySelectorAll('[data-mv-dn]').forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.mvDn);
      const cur = Store.loadDB();
      if (i >= cur.tabs.length - 1) return;
      [cur.tabs[i + 1], cur.tabs[i]] = [cur.tabs[i], cur.tabs[i + 1]];
      Store.mutate('saveTabs', { tabs: cur.tabs });
      renderSettings({ sub: 'tabs' });
    }));
  }

  /* ---------- Subtab 2: แก้ไขข้อมูลบนเว็บแอป และจัดการปีการศึกษา / ภาคเรียน ---------- */
  function renderSiteInfoEditor(box, db) {
    let newCrest = '';
    const terms = Store.getTerms(db);

    box.innerHTML = `
      <div style="margin-bottom:26px;padding-bottom:22px;border-bottom:1px solid var(--line)">
        <h3 style="margin:0 0 4px;font-size:17px"><i class="fa-solid fa-calendar-days" style="color:var(--brand);margin-right:8px"></i>จัดการข้อมูลปีการศึกษา / ภาคเรียน (${terms.length} รายการ)</h3>
        <p class="sub" style="margin-bottom:14px">แอดมินสามารถเพิ่มปีการศึกษา/ภาคเรียนใหม่ ตั้งเป็นภาคเรียนปัจจุบัน หรือลบรายการที่ไม่ใช้แล้ว (ตัวเลือกบนแถบด้านบนจะอัปเดตทันที)</p>

        <form id="addTermForm" class="row c3" style="align-items:end;margin-bottom:14px">
          <label class="fld" style="margin:0">
            <span class="lb">ภาคเรียน</span>
            <select class="inp" name="semester">
              <option value="1">ภาคเรียนที่ 1</option>
              <option value="2">ภาคเรียนที่ 2</option>
              <option value="ฤดูร้อน">ภาคเรียนฤดูร้อน</option>
              <option value="ทั้งปี">ตลอดปีการศึกษา</option>
            </select>
          </label>
          <label class="fld" style="margin:0">
            <span class="lb">ปีการศึกษา (พ.ศ.)</span>
            <input class="inp" name="acadYear" type="number" min="2560" max="2620" value="${new Date().getFullYear() + 544}" placeholder="เช่น 2570" required>
          </label>
          <label class="fld" style="margin:0">
            <span class="lb">ช่วงระยะเวลา (ไม่บังคับ)</span>
            <input class="inp" name="periodNote" placeholder="เช่น พ.ค. 70 – ต.ค. 70">
          </label>
          <div style="grid-column:1/-1;display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            <button class="btn sm" type="submit"><i class="fa-solid fa-plus"></i>เพิ่มปีการศึกษา / ภาคเรียน</button>
            <label class="perm-chip"><input type="checkbox" name="setCurrent" checked>ตั้งเป็นภาคเรียนที่ใช้งานทันที</label>
          </div>
        </form>

        <div class="tablewrap">
          <table class="tb" style="min-width:0">
            <thead><tr><th>รหัส</th><th>ชื่อปีการศึกษา / ภาคเรียน</th><th>รายละเอียดช่วงเวลา</th><th>สถานะ</th><th>จัดการ</th></tr></thead>
            <tbody>
              ${terms.map((t) => `
                <tr>
                  <td><b>${esc(t.id)}</b></td>
                  <td>${esc(t.label)}</td>
                  <td style="color:var(--ink-3);font-size:14px">${esc(t.short || '-')}</td>
                  <td>${t.id === db.term ? '<span class="tag app">ใช้งานปัจจุบัน</span>' : '<span class="tag neu">พร้อมใช้งาน</span>'}</td>
                  <td style="white-space:nowrap">
                    ${t.id !== db.term ? `<button type="button" class="btn ghost sm" data-use-term="${esc(t.id)}">ตั้งเป็นปัจจุบัน</button>` : ''}
                    ${terms.length > 1 ? `<button type="button" class="btn ghost sm" data-del-term="${esc(t.id)}" title="ลบปีการศึกษา"><i class="fa-solid fa-trash"></i></button>` : ''}
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <h3 style="margin:0 0 12px;font-size:17px"><i class="fa-solid fa-school" style="color:var(--brand);margin-right:8px"></i>ข้อมูลสถานศึกษาและเว็บแอป</h3>
      <form id="siteForm">
        <div class="row c2">
          <label class="fld"><span class="lb">ชื่อโรงเรียน</span><input class="inp" name="name" value="${esc(db.school.name)}" required></label>
          <label class="fld"><span class="lb">ชื่อกลุ่มบริหารงาน (แสดงบนแถบเมนูและหัวเว็บ)</span><input class="inp" name="department" value="${esc(db.school.department)}" required></label>
        </div>
        <label class="fld"><span class="lb">สังกัด</span><input class="inp" name="affiliation" value="${esc(db.school.affiliation)}"></label>
        <label class="fld"><span class="lb">คำโปรยหน้าเข้าสู่ระบบ</span><input class="inp" name="subtitle" value="${esc(db.school.subtitle || '')}"></label>
        <div class="row c3">
          <label class="fld"><span class="lb">ชื่อผู้อำนวยการสถานศึกษา</span><input class="inp" name="directorName" value="${esc(db.school.directorName)}"></label>
          <label class="fld"><span class="lb">ชื่อรองผู้อำนวยการฝ่ายวิชาการ</span><input class="inp" name="deputyName" value="${esc(db.school.deputyName)}"></label>
          <label class="fld"><span class="lb">ชื่อหัวหน้างานวิชาการ</span><input class="inp" name="academicHeadName" value="${esc(db.school.academicHeadName || '')}"></label>
        </div>
        <div class="row c2">
          <label class="fld"><span class="lb">ข้อความ Footer ด้านล่างเว็บแอป</span>
            <input class="inp" name="footerText" value="${esc(db.school.footerText || APP_CONFIG.school.footerText)}">
          </label>
          <label class="fld"><span class="lb">รหัสผ่านกลางของโรงเรียน</span>
            <input class="inp" name="defaultPasscode" value="${esc(db.school.defaultPasscode || '1234')}">
          </label>
        </div>
        <label class="fld"><span class="lb">เปลี่ยนรูปตราโรงเรียน (PNG/JPG)</span>
          <input type="file" id="siteCrestInput" accept="image/*">
        </label>
        <button class="btn" type="submit"><i class="fa-solid fa-floppy-disk"></i>บันทึกข้อมูลเว็บแอป</button>
      </form>

      <div style="margin-top:26px;padding-top:18px;border-top:1px solid var(--line)">
        <h3 style="margin:0 0 6px;font-size:15.5px">สำรองข้อมูล / นำเข้า / รีเซ็ตระบบ</h3>
        <div style="display:flex;gap:10px;flex-wrap:wrap">
          <button class="btn ghost sm" id="btnExportJson"><i class="fa-solid fa-download"></i>ส่งออกข้อมูลทั้งหมด (Export JSON)</button>
          <label class="btn ghost sm" style="cursor:pointer;margin:0"><i class="fa-solid fa-upload"></i>นำเข้าข้อมูล (Import JSON)
            <input type="file" id="importJsonIn" accept="application/json" style="display:none">
          </label>
          <button class="btn danger sm" id="btnResetDb"><i class="fa-solid fa-rotate-left"></i>ล้างข้อมูลทั้งหมดเพื่อเริ่มใช้งานใหม่</button>
        </div>
      </div>
    `;

    document.getElementById('addTermForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      const sem = f.semester.value;
      const yr = String(f.acadYear.value || '').trim();
      const note = f.periodNote.value.trim();
      if (!yr) return;

      const id = sem === 'ทั้งปี' ? yr : `${sem}/${yr}`;
      const label = sem === 'ทั้งปี'
        ? `ปีการศึกษา ${yr}`
        : (sem === 'ฤดูร้อน' ? `ภาคเรียนฤดูร้อน ปีการศึกษา ${yr}` : `ภาคเรียนที่ ${sem} ปีการศึกษา ${yr}`);
      const short = note ? `${label} · ${note}` : label;

      const cur = Store.loadDB();
      cur.terms = Store.getTerms(cur).slice();
      if (cur.terms.some((t) => t.id === id)) {
        Utils.toast(`มีข้อมูล "${label}" อยู่ในระบบแล้ว`);
        return;
      }
      cur.terms.unshift({ id, label, short });
      const nextTerm = f.setCurrent.checked ? id : cur.term;
      Store.mutate('saveTerms', { terms: cur.terms, term: nextTerm });
      Utils.okPop();
      Utils.toast(`เพิ่ม "${label}" เรียบร้อยแล้ว`);
      renderSettings({ sub: 'site' });
    });

    box.querySelectorAll('[data-use-term]').forEach((b) => b.addEventListener('click', () => {
      Store.mutate('saveTerms', { term: b.dataset.useTerm });
      Utils.okPop();
      Utils.toast('ตั้งค่าภาคเรียนปัจจุบันเป็น ' + b.dataset.useTerm + ' แล้ว');
      renderSettings({ sub: 'site' });
    }));

    box.querySelectorAll('[data-del-term]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.delTerm;
      const cur = Store.loadDB();
      const list = Store.getTerms(cur);
      if (list.length <= 1) {
        Utils.toast('ต้องมีข้อมูลปีการศึกษาอย่างน้อย 1 รายการ');
        return;
      }
      const target = list.find((x) => x.id === id);
      if (!confirm(`ต้องการลบ "${target ? target.label : id}" ออกจากตัวเลือกใช่หรือไม่?`)) return;
      const nextTerms = list.filter((x) => x.id !== id);
      const nextTerm = cur.term === id ? nextTerms[0].id : cur.term;
      Store.mutate('saveTerms', { terms: nextTerms, term: nextTerm });
      Utils.toast('ลบข้อมูลปีการศึกษาเรียบร้อยแล้ว');
      renderSettings({ sub: 'site' });
    }));

    document.getElementById('siteCrestInput').addEventListener('change', async (e) => {
      if (e.target.files[0]) newCrest = await Utils.compressImageFile(e.target.files[0], 300);
    });

    document.getElementById('siteForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      const patch = {
        name: f.name.value.trim(),
        department: f.department.value.trim(),
        affiliation: f.affiliation.value.trim(),
        subtitle: f.subtitle.value.trim(),
        directorName: f.directorName.value.trim(),
        deputyName: f.deputyName.value.trim(),
        academicHeadName: f.academicHeadName.value.trim(),
        footerText: f.footerText.value.trim(),
        defaultPasscode: f.defaultPasscode.value.trim() || APP_CONFIG.school.defaultPasscode
      };
      if (newCrest) patch.crestUrl = newCrest;
      Store.mutate('saveSchool', { school: patch });
      Utils.okPop();
      Utils.toast('อัปเดตข้อมูลเว็บแอปเรียบร้อยแล้ว');
      renderSettings({ sub: 'site' });
    });

    document.getElementById('btnExportJson').addEventListener('click', () => Store.exportJSON());
    document.getElementById('importJsonIn').addEventListener('change', (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          Store.importJSON(r.result);
          Utils.okPop();
          Utils.toast('นำเข้าข้อมูลเรียบร้อยแล้ว');
          App.go('dash');
        } catch (err) {
          Utils.toast(err.message);
        }
      };
      r.readAsText(f);
    });
    document.getElementById('btnResetDb').addEventListener('click', () => {
      if (!confirm('ยืนยันการล้างข้อมูลทั้งหมดในระบบ (รายชื่อครู เอกสาร และการตั้งค่า) เพื่อเริ่มใช้งานใหม่ใช่หรือไม่?')) return;
      Store.resetDB();
      Utils.toast('ล้างข้อมูลทั้งหมดเรียบร้อยแล้ว กรุณาเข้าสู่ระบบใหม่');
      ViewsCore.renderLogin();
    });
  }

  /* ---------- Subtab 3: ตั้งค่า Google Drive และอีเมลแจ้งเตือนอัตโนมัติ ---------- */
  function renderDriveSettings(box, db) {
    const d = db.drive || {};
    const em = Object.assign({}, APP_CONFIG.defaultEmail, db.email || {});
    const curUser = Store.getCurrentUser(db);
    const pendingFiles = db.submissions.filter((s) => s.driveStatus !== 'synced' && s.fileDataUrl);

    box.innerHTML = `
      <div class="note-box" style="background:var(--blue-l);color:var(--blue)">
        <b>หลักการทำงานของการเก็บไฟล์อัตโนมัติเข้า Google Drive:</b><br>
        เมื่อครูอัปโหลดไฟล์ในแท็บใดก็ตาม ระบบจะส่งไฟล์ไปยังโฟลเดอร์ Google Drive ปลายทาง พร้อมสร้างโฟลเดอร์ย่อยแยกตาม
        <b>ภาคเรียน → หัวข้อแท็บ → กลุ่มสาระการเรียนรู้</b> อัตโนมัติ (และสำหรับแท็บงานรายวิชาทั้ง 6 แท็บ ได้แก่ 01, 02, 03, 04, 05, 07 จะสร้างชั้นที่ 4 ตาม <b>รหัสวิชา</b> พร้อมตั้งชื่อไฟล์เป็น <code>รหัสวิชา_ชื่อไฟล์</code> ให้อัตโนมัติ)
      </div>

      ${!Store.isGAS() ? `
        <div class="note-box" style="background:var(--gold-l);color:var(--gold);margin-bottom:16px">
          <b>สำคัญสำหรับการใช้งานผ่าน GitHub Pages / เว็บภายนอกข้ามเครื่อง:</b><br>
          เพื่อให้ครูและผู้บริหารทุกคนบนเครื่องอื่นเห็นรายชื่อผู้ใช้และข้อมูลที่แอดมินบันทึกไว้เหมือนกันทั้งหมด ให้นำ <b>GAS Web App URL</b> ที่ได้จากการ Deploy <code>gas/Code.gs</code> ไปวางในไฟล์ <code>js/config.js</code> (ตรงช่อง <code>gasWebAppUrl: 'https://script.google.com/...'</code>) แล้วอัปโหลดขึ้น GitHub ด้วยครับ
          ${d.gasWebAppUrl ? `<div style="margin-top:8px"><button type="button" class="btn ghost sm" id="btnCopyConfigLine"><i class="fa-regular fa-copy"></i>คัดลอกบรรทัดตั้งค่าสำหรับ js/config.js</button></div>` : ''}
        </div>` : ''}

      <form id="driveForm">
        <div class="row c2">
          <label class="fld"><span class="lb">Google Drive Root Folder ID หรือ URL โฟลเดอร์หลัก</span>
            <input class="inp" name="rootFolderId" value="${esc(d.rootFolderId || '')}" placeholder="วางลิงก์ https://drive.google.com/drive/folders/... หรือ ID">
            <span class="hint">ระบบจะดึง Folder ID อัตโนมัติแม้คุณจะวางลิงก์เต็ม</span>
          </label>
          <label class="fld"><span class="lb">ชื่อโฟลเดอร์หลัก (สำหรับแสดงเส้นทาง)</span>
            <input class="inp" name="rootFolderName" value="${esc(d.rootFolderName || 'เอกสารกลุ่มบริหารงานวิชาการ_SSWK')}">
          </label>
        </div>

        <label class="fld"><span class="lb">Google Apps Script Web App URL (สำหรับส่งไฟล์เข้า Drive และส่งอีเมลจากหน้าเว็บภายนอก)</span>
          <input class="inp" name="gasWebAppUrl" type="url" value="${esc(d.gasWebAppUrl || '')}" placeholder="https://script.google.com/macros/s/.../exec">
          <span class="hint">นำไฟล์ <code>gas/Code.gs</code> ไป Deploy เป็น Web App แล้วนำลิงก์ <code>/exec</code> มาวางที่นี่ (หากเปิดใช้งานผ่าน Apps Script โดยตรงไม่ต้องกรอก)</span>
        </label>

        <div class="row c2">
          <label class="fld"><span class="lb">จัดระเบียบโฟลเดอร์ย่อยอัตโนมัติใน Google Drive</span>
            <div class="perm-grid" style="margin-top:6px">
              <label class="perm-chip"><input type="checkbox" name="byTerm" ${d.autoSubfolderByTerm !== false ? 'checked' : ''}>แยกตามภาคเรียน</label>
              <label class="perm-chip"><input type="checkbox" name="byTab" ${d.autoSubfolderByTab !== false ? 'checked' : ''}>แยกตามชื่อแท็บ</label>
              <label class="perm-chip"><input type="checkbox" name="bySubject" ${d.autoSubfolderBySubject !== false ? 'checked' : ''}>แยกตามกลุ่มสาระฯ</label>
            </div>
          </label>
          <label class="fld"><span class="lb">ขนาดไฟล์สูงสุดต่อครั้ง (MB)</span>
            <input class="inp" type="number" name="maxFileSizeMB" min="1" max="50" value="${Number(d.maxFileSizeMB || 10)}">
          </label>
        </div>

        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:8px">
          <button class="btn" type="submit"><i class="fa-solid fa-floppy-disk"></i>บันทึกการตั้งค่า Google Drive</button>
          <button class="btn ghost" type="button" id="btnTestDrive"><i class="fa-solid fa-plug"></i>ทดสอบการเชื่อมต่อ Drive</button>
          <button class="btn ghost" type="button" id="btnDiagnoseSheets"><i class="fa-solid fa-table"></i>ตรวจสอบฐานข้อมูล Sheets</button>
          <button class="btn ghost" type="button" id="btnPushLocalDb"><i class="fa-solid fa-cloud-arrow-up"></i>ส่งข้อมูลเครื่องนี้ขึ้น Sheets</button>
          <button class="btn ghost" type="button" id="btnSyncCloudDb"><i class="fa-solid fa-rotate"></i>ดึงข้อมูลล่าสุดจาก Sheets</button>
          ${pendingFiles.length ? `<button class="btn ghost" type="button" id="btnSyncAll"><i class="fa-solid fa-cloud-arrow-up"></i>ซิงค์ไฟล์ที่รอส่งขึ้น Drive (${pendingFiles.length} ไฟล์)</button>` : ''}
        </div>
      </form>
      <div id="driveTestResult" style="margin-top:12px"></div>

      <div style="margin-top:28px;padding-top:22px;border-top:1px solid var(--line)">
        <h3 style="margin:0 0 4px;font-size:17px"><i class="fa-solid fa-envelope-circle-check" style="color:var(--brand);margin-right:8px"></i>ตั้งค่าการส่งอีเมลแจ้งเตือนอัตโนมัติ (อีเมลองค์กร)</h3>
        <p class="sub" style="margin-bottom:14px">ส่งอีเมลแจ้งผู้ส่งงานอัตโนมัติทุกครั้งเมื่อมีการส่งเอกสาร และทุกครั้งที่สถานะเปลี่ยนแปลง (ผ่านการตรวจ / อนุมัติ / ส่งกลับแก้ไข) ตามอีเมลองค์กรที่แอดมินลงทะเบียนไว้ให้ผู้ใช้แต่ละคน</p>

        <form id="emailCfgForm">
          <div class="fld">
            <span class="lb">เงื่อนไขการส่งอีเมลแจ้งเตือน</span>
            <div class="perm-grid">
              <label class="perm-chip"><input type="checkbox" name="enabled" ${em.enabled !== false ? 'checked' : ''}>เปิดใช้งานการส่งอีเมลแจ้งเตือนอัตโนมัติ</label>
              <label class="perm-chip"><input type="checkbox" name="notifyOnSubmit" ${em.notifyOnSubmit !== false ? 'checked' : ''}>แจ้งเตือนทุกครั้งเมื่อส่งเอกสารใหม่</label>
              <label class="perm-chip"><input type="checkbox" name="notifyOnStatusChange" ${em.notifyOnStatusChange !== false ? 'checked' : ''}>แจ้งเตือนทุกครั้งเมื่อสถานะเอกสารเปลี่ยนแปลง</label>
              <label class="perm-chip"><input type="checkbox" name="strictOrgDomain" ${em.strictOrgDomain !== false ? 'checked' : ''}>จำกัดส่งเฉพาะอีเมลองค์กรที่กำหนด</label>
            </div>
          </div>

          <div class="row c2">
            <label class="fld"><span class="lb">โดเมนอีเมลองค์กร</span>
              <input class="inp" name="orgDomain" value="${esc(em.orgDomain || 'sswk.ac.th')}" placeholder="เช่น sswk.ac.th">
              <span class="hint">ระบบจะตรวจสอบอีเมลผู้ส่งงานที่แอดมินลงทะเบียนไว้ให้ตรงกับ @${esc(em.orgDomain || 'sswk.ac.th')}</span>
            </label>
            <label class="fld"><span class="lb">ชื่อผู้ส่งที่แสดงในอีเมล</span>
              <input class="inp" name="senderName" value="${esc(em.senderName || '')}" placeholder="ระบบกลุ่มบริหารงานวิชาการ โรงเรียนสุรศักดิ์วิทยาคม">
            </label>
          </div>

          <div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
            <button class="btn" type="submit"><i class="fa-solid fa-floppy-disk"></i>บันทึกการตั้งค่าอีเมล</button>
          </div>
        </form>

        <div class="toolbar" style="margin-top:16px">
          <input class="inp grow" id="testEmailAddr" type="email" value="${esc((curUser && curUser.email) || '')}" placeholder="กรอกอีเมลองค์กรเพื่อทดสอบส่ง เช่น name@${esc(em.orgDomain || 'sswk.ac.th')}">
          <button class="btn ghost sm" type="button" id="btnTestEmail"><i class="fa-solid fa-paper-plane"></i>ทดสอบส่งอีเมลแจ้งเตือน</button>
        </div>
        <div id="emailTestResult" style="margin-top:8px"></div>
      </div>
    `;

    document.getElementById('driveForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      const cur = Store.loadDB();
      const nextDrive = {
        enabled: true,
        rootFolderId: DriveService.extractFolderId(f.rootFolderId.value),
        rootFolderName: f.rootFolderName.value.trim() || 'เอกสารกลุ่มบริหารงานวิชาการ_SSWK',
        gasWebAppUrl: f.gasWebAppUrl.value.trim(),
        autoSubfolderByTerm: f.byTerm.checked,
        autoSubfolderByTab: f.byTab.checked,
        autoSubfolderBySubject: f.bySubject.checked,
        maxFileSizeMB: Number(f.maxFileSizeMB.value) || 10
      };
      Store.mutate('saveDrive', { drive: nextDrive });
      Utils.okPop();
      Utils.toast('บันทึกการตั้งค่า Google Drive เรียบร้อยแล้ว');
      renderSettings({ sub: 'drive' });
    });

    document.getElementById('btnTestDrive').addEventListener('click', async () => {
      const resBox = document.getElementById('driveTestResult');
      resBox.innerHTML = '<span class="hint">กำลังทดสอบการเชื่อมต่อ...</span>';
      const res = await DriveService.testConnection(Store.loadDB());
      resBox.innerHTML = `<div class="note-box" style="background:${res.ok ? 'var(--ok-l)' : 'var(--red-l)'};color:${res.ok ? 'var(--ok)' : 'var(--red)'}">${esc(res.message || (res.ok ? 'เชื่อมต่อสำเร็จ' : 'เชื่อมต่อไม่สำเร็จ'))}</div>`;
    });

    const copyCfgBtn = document.getElementById('btnCopyConfigLine');
    if (copyCfgBtn) {
      copyCfgBtn.addEventListener('click', () => {
        const line = `gasWebAppUrl: '${(Store.loadDB().drive && Store.loadDB().drive.gasWebAppUrl) || ''}',`;
        if (navigator.clipboard) navigator.clipboard.writeText(line).then(() => Utils.toast('คัดลอกแล้ว: ' + line));
        else prompt('คัดลอกบรรทัดนี้ไปวางใน js/config.js:', line);
      });
    }

    document.getElementById('btnDiagnoseSheets').addEventListener('click', async () => {
      const resBox = document.getElementById('driveTestResult');
      resBox.innerHTML = '<span class="hint">กำลังตรวจสอบฐานข้อมูล Google Sheets...</span>';
      const r = await Store.diagnoseCloud();
      if (r && r.ok) {
        resBox.innerHTML = `<div class="note-box" style="background:var(--ok-l);color:var(--ok)">
          <b>เชื่อมต่อ Google Sheets สำเร็จ!</b> ชื่อไฟล์: <b>${esc(r.spreadsheetName)}</b><br>
          ข้อมูลบนคลาวด์ปัจจุบัน: ผู้ใช้ <b>${r.usersCount} คน</b> · แท็บ <b>${r.tabsCount} แท็บ</b> · เอกสาร <b>${r.submissionsCount} ฉบับ</b> (v${r.dbVersion})
          ${r.spreadsheetUrl ? ` · <a href="${esc(r.spreadsheetUrl)}" target="_blank" rel="noopener"><b>เปิดดู Google Sheets</b></a>` : ''}
        </div>`;
      } else {
        resBox.innerHTML = `<div class="note-box" style="background:var(--red-l);color:var(--red)">เชื่อมต่อฐานข้อมูล Google Sheets ไม่สำเร็จ: ${esc((r && r.error) || 'ไม่ทราบสาเหตุ')}</div>`;
      }
    });

    document.getElementById('btnPushLocalDb').addEventListener('click', async () => {
      if (!confirm('ยืนยันการส่งข้อมูลทั้งหมดในเครื่องนี้ (รายชื่อผู้ใช้ แท็บ ปีการศึกษา เอกสาร) ขึ้นไปบันทึกบน Google Sheets ใช่หรือไม่?')) return;
      const cur = Store.loadDB();
      await Store.mutate('replaceFullDB', { db: cur });
      Utils.okPop();
      Utils.toast(`ส่งข้อมูลขึ้น Google Sheets แล้ว (ผู้ใช้ ${cur.users.length} คน)`);
    });

    document.getElementById('btnSyncCloudDb').addEventListener('click', async () => {
      const res = await Store.syncFromCloud();
      if (res && res.ok) {
        Utils.okPop();
        Utils.toast('ซิงค์ฐานข้อมูลจาก Google Sheets เรียบร้อยแล้ว');
        renderSettings({ sub: 'drive' });
      } else {
        Utils.toast('ยังไม่พบการเชื่อมต่อ Google Sheets (กรุณาใส่ Web App URL และบันทึกก่อน)');
      }
    });

    const syncAllBtn = document.getElementById('btnSyncAll');
    if (syncAllBtn) {
      syncAllBtn.addEventListener('click', async () => {
        const cur = Store.loadDB();
        let okCnt = 0;
        for (const s of cur.submissions) {
          if (s.driveStatus !== 'synced' && s.fileDataUrl) {
            const tab = cur.tabs.find((t) => t.id === s.tabId);
            const r = await DriveService.uploadSubmissionFile(s, tab, cur);
            await Store.mutate('patchSubmissionDrive', {
              id: s.id,
              driveStatus: r.driveStatus,
              driveFileId: r.driveFileId,
              driveFileUrl: r.driveFileUrl,
              driveFolderPath: r.driveFolderPath
            });
            if (r.driveStatus === 'synced') okCnt++;
          }
        }
        Utils.toast(`ซิงค์ไฟล์เข้า Google Drive สำเร็จ ${okCnt} ไฟล์`);
        renderSettings({ sub: 'drive' });
      });
    }

    document.getElementById('emailCfgForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      const cur = Store.loadDB();
      const nextEmail = {
        enabled: f.enabled.checked,
        notifyOnSubmit: f.notifyOnSubmit.checked,
        notifyOnStatusChange: f.notifyOnStatusChange.checked,
        strictOrgDomain: f.strictOrgDomain.checked,
        orgDomain: f.orgDomain.value.trim().replace(/^@/, '') || 'sswk.ac.th',
        senderName: f.senderName.value.trim() || `${cur.school.department} ${cur.school.name}`
      };
      Store.mutate('saveEmail', { email: nextEmail });
      Utils.okPop();
      Utils.toast('บันทึกการตั้งค่าการแจ้งเตือนอีเมลเรียบร้อยแล้ว');
      renderSettings({ sub: 'drive' });
    });

    document.getElementById('btnTestEmail').addEventListener('click', async () => {
      const addr = document.getElementById('testEmailAddr').value.trim();
      const resBox = document.getElementById('emailTestResult');
      resBox.innerHTML = '<span class="hint">กำลังส่งอีเมลทดสอบ...</span>';
      const res = await NotifyService.sendTestEmail(addr, Store.loadDB());
      resBox.innerHTML = `<div class="note-box" style="background:${res.ok ? 'var(--ok-l)' : 'var(--red-l)'};color:${res.ok ? 'var(--ok)' : 'var(--red)'}">${esc(res.message || (res.ok ? 'ส่งอีเมลทดสอบสำเร็จ' : 'ส่งอีเมลไม่สำเร็จ'))}</div>`;
    });
  }

  /* ---------- Subtab 4: จัดการผู้ใช้งานและกำหนดสิทธิ์ (RBAC) ---------- */
  function renderUsersRbacManager(box, db) {
    const elevatedRoles = APP_CONFIG.roles.filter((r) => !r.base);

    box.innerHTML = `
      <div class="note-box" style="background:var(--ok-l);color:var(--ok)">
        <b>นโยบายสิทธิ์การใช้งาน:</b> ครูและบุคลากรทุกคนมีสิทธิ์ <b>ครู</b> เป็นพื้นฐาน (หัวหน้ากลุ่มสาระฯ / หัวหน้างานวิชาการ ใช้งานได้ทั้งครูและตำแหน่งที่กำหนด) ·
        ตำแหน่ง <b>รองผู้อำนวยการ</b> และ <b>ผู้อำนวยการ</b> แยกเข้าสู่ระบบทางแท็บ <b>"ผู้บริหาร"</b> (นำออกจากระบบครู แต่ยังคงสิทธิ์ผู้บริหารครบถ้วน)
      </div>

      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
        <b style="font-size:16px">รายชื่อผู้ใช้งานและสิทธิ์ทั้งหมด (${db.users.length} คน)</b>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn ghost sm" id="btnDlTemplate"><i class="fa-solid fa-file-csv"></i>ไฟล์ต้นแบบ (.csv)</button>
          <button class="btn ghost sm" id="btnImportUsers"><i class="fa-solid fa-file-import"></i>นำเข้าครู (.xlsx / .csv)</button>
          <button class="btn sm" id="btnAddUser"><i class="fa-solid fa-user-plus"></i>เพิ่มผู้ใช้งานใหม่</button>
        </div>
      </div>

      <div class="tablewrap">
        <table class="tb">
          <thead><tr><th>ชื่อ-สกุล / ตำแหน่ง</th><th>กลุ่มสาระการเรียนรู้</th><th>สิทธิ์ที่ใช้งานได้ (ติ๊กกำหนดโดยแอดมิน)</th><th>จัดการ</th></tr></thead>
          <tbody>
            ${db.users.map((u) => `
              <tr>
                <td>
                  <b>${esc(u.name)}</b>
                  <div style="font-size:12px;color:var(--ink-3)">
                    ${esc(u.position)} ·
                    ${u.email
                      ? `<span style="color:var(--ok)"><i class="fa-regular fa-envelope" style="margin-right:3px"></i>${esc(u.email)}</span>`
                      : '<span style="color:var(--red)"><i class="fa-solid fa-triangle-exclamation" style="margin-right:3px"></i>ยังไม่ระบุอีเมลองค์กร</span>'}
                  </div>
                </td>
                <td>${esc(u.subjectGroup)}</td>
                <td>
                  <div class="perm-grid">
                    ${Store.isExecutive(u)
                      ? `<span class="tag chk" title="เข้าสู่ระบบผ่านแท็บผู้บริหาร (แยกจากระบบครู)"><i class="fa-solid fa-crown" style="margin-right:4px"></i>ผู้บริหาร</span>`
                      : `<span class="tag app" title="สิทธิ์พื้นฐานสำหรับครูทุกคน"><i class="fa-solid fa-check" style="margin-right:4px"></i>ครู</span>`}
                    ${elevatedRoles.map((r) => `
                      <label class="perm-chip">
                        <input type="checkbox" data-perm-u="${esc(u.id)}" data-perm-r="${r.id}" ${u.roles.includes(r.id) ? 'checked' : ''}>
                        ${esc(r.short)}
                      </label>
                    `).join('')}
                  </div>
                </td>
                <td style="white-space:nowrap">
                  <button class="btn ghost sm" data-edit-u="${esc(u.id)}">แก้ไข</button>
                  <button class="btn ghost sm" data-rstpw-u="${esc(u.id)}" title="รีเซ็ตรหัสผ่านกลับเป็นรหัสเริ่มต้น"><i class="fa-solid fa-key"></i></button>
                  ${db.users.length > 1 ? `<button class="btn ghost sm" data-del-u="${esc(u.id)}" title="ลบผู้ใช้"><i class="fa-solid fa-trash"></i></button>` : ''}
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    `;

    // บันทึกสิทธิ์ทันทีเมื่อแอดมินติ๊ก Checkbox
    box.querySelectorAll('input[data-perm-u]').forEach((cb) => {
      cb.addEventListener('change', async () => {
        const uidVal = cb.dataset.permU;
        const roleVal = cb.dataset.permR;
        const cur = Store.loadDB();
        const target = cur.users.find((x) => x.id === uidVal);
        if (!target) return;

        if (roleVal === 'admin' && !cb.checked) {
          const otherAdmins = cur.users.filter((x) => x.id !== uidVal && x.roles.includes('admin'));
          if (!otherAdmins.length) {
            cb.checked = true;
            Utils.toast('ต้องมีผู้ดูแลระบบ (แอดมิน) อย่างน้อย 1 คน');
            return;
          }
        }

        const set = new Set(target.roles || []);
        if (cb.checked) set.add(roleVal);
        else set.delete(roleVal);
        const nextRoles = Store.normalizeRoles(Array.from(set), target.position);
        await Store.mutate('updateUserRoles', { id: uidVal, roles: nextRoles });
        Utils.toast(`อัปเดตสิทธิ์ของ ${target.name} เรียบร้อยแล้ว`);
        renderSettings({ sub: 'users' });
      });
    });

    function openUserModal(uObj) {
      const isEdit = !!uObj;
      const u = uObj || {
        id: uid('u'), name: '', position: 'ครู', rank: 'ชำนาญการ',
        subjectGroup: APP_CONFIG.subjectGroups[0], email: '', phone: '',
        roles: ['teacher'], password: '', signature: ''
      };

      Utils.openModal(`
        <h2 style="margin:0 0 8px">${isEdit ? 'แก้ไขข้อมูลและสิทธิ์ผู้ใช้งาน' : 'เพิ่มผู้ใช้งานใหม่'}</h2>
        <form id="userModalForm">
          <label class="fld"><span class="lb">ชื่อ-สกุล</span><input class="inp" name="name" value="${esc(u.name)}" required placeholder="เช่น นายสมชาย รักเรียน"></label>
          <div class="row c2">
            <label class="fld"><span class="lb">ตำแหน่ง</span>
              <select class="inp" name="position">${APP_CONFIG.positions.map((p) => `<option ${p === u.position ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
            </label>
            <label class="fld"><span class="lb">วิทยฐานะ</span>
              <select class="inp" name="rank">${APP_CONFIG.ranks.map((r) => `<option ${r === u.rank ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>
            </label>
          </div>
          <label class="fld"><span class="lb">กลุ่มสาระการเรียนรู้ / สังกัดงาน</span>
            <select class="inp" name="subjectGroup">${APP_CONFIG.subjectGroups.map((g) => `<option ${g === u.subjectGroup ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>
          </label>
          <div class="row c2">
            <label class="fld"><span class="lb">อีเมล (@sswk.ac.th)</span><input class="inp" name="email" type="email" value="${esc(u.email || '')}" placeholder="name@sswk.ac.th"></label>
            <label class="fld"><span class="lb">เบอร์โทรศัพท์</span><input class="inp" name="phone" value="${esc(u.phone || '')}"></label>
          </div>
          <div class="fld">
            <span class="lb">กำหนดสิทธิ์การใช้งานเพิ่มเติม (พื้นฐานเป็น "ครู" ทุกคน)</span>
            <div class="perm-grid">
              ${elevatedRoles.map((r) => `
                <label class="perm-chip">
                  <input type="checkbox" name="erole" value="${r.id}" ${u.roles.includes(r.id) ? 'checked' : ''}>
                  ${esc(r.label)}
                </label>
              `).join('')}
            </div>
          </div>
          <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:14px">
            <button type="button" class="btn ghost sm" onclick="Utils.closeModal()">ยกเลิก</button>
            <button type="submit" class="btn sm"><i class="fa-solid fa-floppy-disk"></i>บันทึก</button>
          </div>
        </form>
      `);

      document.getElementById('userModalForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = e.target;
        const subBtn = f.querySelector('button[type="submit"]');
        if (subBtn) { subBtn.disabled = true; subBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>กำลังบันทึก...'; }
        const checkedRoles = Array.from(f.querySelectorAll('input[name="erole"]:checked')).map((x) => x.value);
        const nextU = Object.assign({}, u, {
          name: f.name.value.trim(),
          position: f.position.value,
          rank: f.rank.value,
          subjectGroup: f.subjectGroup.value,
          email: f.email.value.trim(),
          phone: f.phone.value.trim(),
          roles: Store.normalizeRoles(checkedRoles, f.position.value)
        });
        await Store.mutate('upsertUser', { user: nextU });
        Utils.closeModal();
        Utils.okPop();
        Utils.toast(isEdit ? 'บันทึกข้อมูลผู้ใช้และซิงค์ขึ้นระบบแล้ว' : 'เพิ่มผู้ใช้งานใหม่และซิงค์ขึ้นระบบแล้ว');
        renderSettings({ sub: 'users' });
      });
    }

    function openImportTeachersModal() {
      let parsedRows = [];

      function pickVal(row, keys) {
        const rowKeys = Object.keys(row || {});
        for (const k of keys) {
          const found = rowKeys.find((rk) => rk.trim().toLowerCase() === k.toLowerCase() || rk.trim().includes(k));
          if (found && String(row[found] || '').trim() !== '') return String(row[found]).trim();
        }
        return '';
      }

      Utils.openModal(`
        <h2 style="margin:0 0 6px"><i class="fa-solid fa-file-excel" style="color:var(--ok);margin-right:8px"></i>นำเข้าข้อมูลครูจากไฟล์ภายนอก (.xlsx / .csv)</h2>
        <p style="margin:0 0 14px;color:var(--ink-3);font-size:14.5px">
          ระบบจะนำเข้าข้อมูลครูด้วยสิทธิ์พื้นฐาน <b>"ครู"</b> โดยอัตโนมัติ (หรือผู้บริหารหากตำแหน่งเป็นรอง ผอ./ผอ.) จากนั้นแอดมินสามารถติ๊กกำหนดสิทธิ์เพิ่มเติมได้ทันทีในตารางด้านหลัง
        </p>

        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
          <button type="button" class="btn ghost sm" id="impDlTpl"><i class="fa-solid fa-download"></i>ดาวน์โหลดไฟล์ต้นแบบ CSV</button>
        </div>

        <label class="fileinput" id="impDropZone">
          <i class="fa-solid fa-cloud-arrow-up" style="margin-right:8px"></i>เลือกไฟล์รายชื่อครู (.xlsx, .xls หรือ .csv)
          <input type="file" id="impFileInput" accept=".xlsx,.xls,.csv">
        </label>
        <p class="hint" id="impStatus" style="margin:8px 0 12px">รองรับคอลัมน์: ชื่อ-สกุล, ตำแหน่ง, วิทยฐานะ, กลุ่มสาระการเรียนรู้, อีเมล, เบอร์โทรศัพท์</p>

        <div id="impPreviewBox"></div>

        <label class="perm-chip" style="margin-top:12px">
          <input type="checkbox" id="impSkipDup" checked>ข้ามรายชื่อที่มีชื่อ-สกุลหรืออีเมลซ้ำในระบบอยู่แล้ว
        </label>

        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px">
          <button type="button" class="btn ghost sm" onclick="Utils.closeModal()">ยกเลิก</button>
          <button type="button" class="btn sm" id="impConfirmBtn" disabled><i class="fa-solid fa-check"></i>ยืนยันนำเข้าข้อมูล</button>
        </div>
      `);

      document.getElementById('impDlTpl').addEventListener('click', () => Utils.downloadTeacherTemplateCsv());

      document.getElementById('impFileInput').addEventListener('change', async (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const stEl = document.getElementById('impStatus');
        const prevBox = document.getElementById('impPreviewBox');
        const confirmBtn = document.getElementById('impConfirmBtn');

        try {
          const raw = await Utils.parseSpreadsheetFile(f);
          parsedRows = raw.map((r) => {
            const name = pickVal(r, ['ชื่อ-สกุล', 'ชื่อสกุล', 'ชื่อ', 'name', 'fullname']);
            const position = pickVal(r, ['ตำแหน่ง', 'position']) || 'ครู';
            const rank = pickVal(r, ['วิทยฐานะ', 'rank']) || 'ไม่มีวิทยฐานะ';
            const subjectGroup = pickVal(r, ['กลุ่มสาระการเรียนรู้', 'กลุ่มสาระ', 'subjectgroup', 'subject', 'department']) || APP_CONFIG.subjectGroups[0];
            const email = pickVal(r, ['อีเมล', 'email', 'e-mail']);
            const phone = pickVal(r, ['เบอร์โทรศัพท์', 'เบอร์โทร', 'โทรศัพท์', 'phone', 'tel']);
            return { name, position, rank, subjectGroup, email, phone };
          }).filter((x) => x.name);

          if (!parsedRows.length) {
            stEl.textContent = 'ไม่พบข้อมูลรายชื่อครูในไฟล์ที่เลือก (ตรวจสอบหัวคอลัมน์ "ชื่อ-สกุล")';
            prevBox.innerHTML = '';
            confirmBtn.disabled = true;
            return;
          }

          stEl.innerHTML = `พบรายชื่อพร้อมนำเข้า <b style="color:var(--ok)">${parsedRows.length} คน</b> จากไฟล์ <b>${esc(f.name)}</b>`;
          prevBox.innerHTML = `
            <div class="tablewrap" style="max-height:240px;overflow:auto">
              <table class="tb" style="min-width:0;font-size:13.5px">
                <thead><tr><th>#</th><th>ชื่อ-สกุล</th><th>ตำแหน่ง</th><th>กลุ่มสาระฯ</th><th>อีเมล</th></tr></thead>
                <tbody>
                  ${parsedRows.slice(0, 30).map((r, i) => `
                    <tr><td>${i + 1}</td><td><b>${esc(r.name)}</b></td><td>${esc(r.position)}</td><td>${esc(r.subjectGroup)}</td><td>${esc(r.email || '-')}</td></tr>
                  `).join('')}
                  ${parsedRows.length > 30 ? `<tr><td colspan="5" style="text-align:center;color:var(--ink-3)">... และอีก ${parsedRows.length - 30} รายการ ...</td></tr>` : ''}
                </tbody>
              </table>
            </div>`;
          confirmBtn.disabled = false;
        } catch (err) {
          stEl.textContent = 'เกิดข้อผิดพลาด: ' + err.message;
          prevBox.innerHTML = '';
          confirmBtn.disabled = true;
        }
      });

      document.getElementById('impConfirmBtn').addEventListener('click', async () => {
        if (!parsedRows.length) return;
        const confirmBtn = document.getElementById('impConfirmBtn');
        if (confirmBtn) { confirmBtn.disabled = true; confirmBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>กำลังบันทึกขึ้นฐานข้อมูล...'; }
        const skipDup = document.getElementById('impSkipDup').checked;
        const cur = Store.loadDB();
        const existingNames = new Set(cur.users.map((u) => u.name.trim().toLowerCase()));
        const existingEmails = new Set(cur.users.map((u) => (u.email || '').trim().toLowerCase()).filter(Boolean));

        const newUsers = [];
        let added = 0, skipped = 0;
        parsedRows.forEach((r) => {
          const nKey = r.name.trim().toLowerCase();
          const eKey = (r.email || '').trim().toLowerCase();
          if (skipDup && (existingNames.has(nKey) || (eKey && existingEmails.has(eKey)))) {
            skipped++;
            return;
          }
          newUsers.push({
            id: uid('u'),
            name: r.name,
            position: r.position,
            rank: r.rank,
            subjectGroup: r.subjectGroup,
            email: r.email,
            phone: r.phone,
            roles: Store.normalizeRoles([], r.position),
            password: '',
            signature: ''
          });
          existingNames.add(nKey);
          if (eKey) existingEmails.add(eKey);
          added++;
        });
        if (newUsers.length) await Store.mutate('bulkImportUsers', { users: newUsers, skipDup });
        Utils.closeModal();
        Utils.okPop();
        Utils.toast(`นำเข้าข้อมูลครูสำเร็จ ${added} คน` + (skipped ? ` (ข้ามรายการซ้ำ ${skipped} คน)` : '') + ' — ซิงค์ฐานข้อมูลเรียบร้อยแล้ว', 3800);
        renderSettings({ sub: 'users' });
      });
    }

    document.getElementById('btnDlTemplate').addEventListener('click', () => Utils.downloadTeacherTemplateCsv());
    document.getElementById('btnImportUsers').addEventListener('click', () => openImportTeachersModal());
    document.getElementById('btnAddUser').addEventListener('click', () => openUserModal(null));
    box.querySelectorAll('[data-edit-u]').forEach((b) => b.addEventListener('click', () => {
      const target = db.users.find((x) => x.id === b.dataset.editU);
      if (target) openUserModal(target);
    }));
    box.querySelectorAll('[data-rstpw-u]').forEach((b) => b.addEventListener('click', async () => {
      const target = db.users.find((x) => x.id === b.dataset.rstpwU);
      if (!target || !confirm(`รีเซ็ตรหัสผ่านของ "${target.name}" กลับเป็นรหัสผ่านเริ่มต้นของโรงเรียนใช่หรือไม่?`)) return;
      await Store.mutate('updateUserPassword', { id: target.id, password: '' });
      Utils.okPop();
      Utils.toast(`รีเซ็ตรหัสผ่านของ ${target.name} เรียบร้อยแล้ว`);
    }));
    box.querySelectorAll('[data-del-u]').forEach((b) => b.addEventListener('click', async () => {
      const target = db.users.find((x) => x.id === b.dataset.delU);
      if (!target || !confirm(`ต้องการลบผู้ใช้งาน "${target.name}" ใช่หรือไม่?`)) return;
      await Store.mutate('deleteUser', { id: b.dataset.delU });
      Utils.toast('ลบผู้ใช้งานเรียบร้อยแล้ว');
      renderSettings({ sub: 'users' });
    }));
  }

  /* ---------- ข้อมูลส่วนตัวและลายเซ็น ---------- */
  function renderProfile() {
    const el = ViewsCore.renderShell('profile', 'ข้อมูลส่วนตัวและลายเซ็น');
    const db = Store.loadDB();
    const user = Store.getCurrentUser(db);

    el.innerHTML = `
      <div class="card">
        <h2>ข้อมูลส่วนตัว</h2>
        <p class="sub">สิทธิ์การใช้งานปัจจุบันของท่าน (กำหนดโดยแอดมิน): ${user.roles.map((r) => `<span class="tag app" style="margin-right:4px">${esc(ViewsCore.roleInfo(r).label)}</span>`).join('')}</p>
        <form id="pf">
          <div class="row c2">
            <label class="fld"><span class="lb">ชื่อ-สกุล</span><input class="inp" name="name" value="${esc(user.name)}" required></label>
            <label class="fld"><span class="lb">กลุ่มสาระการเรียนรู้</span>
              <select class="inp" name="subjectGroup">${APP_CONFIG.subjectGroups.map((g) => `<option ${g === user.subjectGroup ? 'selected' : ''}>${esc(g)}</option>`).join('')}</select>
            </label>
          </div>
          <div class="row c2">
            <label class="fld"><span class="lb">ตำแหน่ง</span>
              <select class="inp" name="position">${APP_CONFIG.positions.map((p) => `<option ${p === user.position ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>
            </label>
            <label class="fld"><span class="lb">วิทยฐานะ</span>
              <select class="inp" name="rank">${APP_CONFIG.ranks.map((r) => `<option ${r === user.rank ? 'selected' : ''}>${esc(r)}</option>`).join('')}</select>
            </label>
          </div>
          <div class="row c2">
            <label class="fld"><span class="lb">อีเมล</span><input class="inp" name="email" type="email" value="${esc(user.email || '')}"></label>
            <label class="fld"><span class="lb">เบอร์โทรศัพท์</span><input class="inp" name="phone" value="${esc(user.phone || '')}"></label>
          </div>

          <label class="fld" style="margin-bottom:6px"><span class="lb">ลายเซ็นดิจิทัลประจำตัว (ใช้ลงนามเอกสารวิชาการ)</span></label>
          <canvas class="sig-pad" id="myPadSig" width="640" height="150"></canvas>
          <div class="no-print" style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:8px">
            <label class="btn ghost sm" style="cursor:pointer;margin:0"><i class="fa-solid fa-image"></i>แนบไฟล์ภาพลายเซ็น
              <input type="file" id="myPadImg" accept="image/*" style="display:none">
            </label>
            <button class="btn ghost sm" type="button" id="myPadClear">ล้างลายเซ็น</button>
          </div>
          <div style="margin-top:16px"><button class="btn" type="submit"><i class="fa-solid fa-floppy-disk"></i>บันทึกข้อมูล</button></div>
        </form>
      </div>

      <div class="card">
        <h2>เปลี่ยนรหัสผ่าน</h2>
        <p class="sub">เมื่อเปลี่ยนรหัสผ่าน ระบบจะส่งรหัสผ่านใหม่ไปยังอีเมลของท่าน (${user.email ? `<b>${esc(user.email)}</b>` : '<span style="color:var(--red)">ยังไม่ได้ระบุอีเมล — กรุณากรอกอีเมลด้านบนและบันทึกก่อน</span>'}) โดยอัตโนมัติ</p>
        <form id="pwF">
          <div class="row c3">
            <label class="fld"><span class="lb">รหัสผ่านปัจจุบัน</span><input class="inp" type="password" name="old" required></label>
            <label class="fld"><span class="lb">รหัสผ่านใหม่</span><input class="inp" type="password" name="n1" required minlength="4"></label>
            <label class="fld"><span class="lb">ยืนยันรหัสผ่านใหม่</span><input class="inp" type="password" name="n2" required minlength="4"></label>
          </div>
          <div style="display:flex;gap:9px;flex-wrap:wrap">
            <button class="btn" type="submit">เปลี่ยนรหัสผ่าน</button>
            <button class="btn ghost" type="button" id="pwBack">กลับไปใช้รหัสกลาง</button>
          </div>
        </form>
      </div>
    `;

    const pad = Utils.initSigPad(document.getElementById('myPadSig'), { initialDataUrl: user.signature });
    document.getElementById('myPadClear').addEventListener('click', () => pad.clear());
    document.getElementById('myPadImg').addEventListener('change', (e) => {
      if (e.target.files[0]) pad.loadImageFileRemoveWhiteBg(e.target.files[0]);
    });

    document.getElementById('pf').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = e.target;
      const updatedUser = Object.assign({}, user, {
        name: f.name.value.trim(),
        subjectGroup: f.subjectGroup.value,
        position: f.position.value,
        rank: f.rank.value,
        email: f.email.value.trim(),
        phone: f.phone.value.trim(),
        signature: pad.toDataURL()
      });
      Store.mutate('upsertUser', { user: updatedUser });
      Utils.okPop();
      Utils.toast('บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว');
      renderProfile();
    });

    document.getElementById('pwF').addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = e.target;
      if (!Store.verifyPassword(user, f.old.value, db)) { Utils.toast('รหัสผ่านปัจจุบันไม่ถูกต้อง'); return; }
      if (f.n1.value !== f.n2.value) { Utils.toast('รหัสผ่านใหม่ไม่ตรงกัน'); return; }
      const submitBtn = f.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>กำลังเปลี่ยนรหัสผ่านและส่งอีเมล...';
      }
      const newPw = f.n1.value;
      await Store.mutate('updateUserPassword', { id: user.id, password: newPw });
      const freshDb = Store.loadDB();
      const freshUser = Store.getCurrentUser(freshDb) || user;
      const mailRes = await NotifyService.sendPasswordChangedEmail(freshUser, newPw, freshDb, { isReset: false });
      Utils.okPop();
      Utils.toast(mailRes && mailRes.ok
        ? `เปลี่ยนรหัสผ่านเรียบร้อยแล้ว · ${mailRes.message}`
        : `เปลี่ยนรหัสผ่านเรียบร้อยแล้ว (${(mailRes && mailRes.message) || 'ไม่สามารถส่งอีเมลได้'})`, 5000);
      renderProfile();
    });
    document.getElementById('pwBack').addEventListener('click', async () => {
      const btn = document.getElementById('pwBack');
      if (btn) btn.disabled = true;
      await Store.mutate('updateUserPassword', { id: user.id, password: '' });
      const freshDb = Store.loadDB();
      const freshUser = Store.getCurrentUser(freshDb) || user;
      const defPw = (freshDb.school && freshDb.school.defaultPasscode) || APP_CONFIG.school.defaultPasscode;
      const mailRes = await NotifyService.sendPasswordChangedEmail(freshUser, defPw, freshDb, { isReset: true });
      Utils.okPop();
      Utils.toast(mailRes && mailRes.ok
        ? `กลับไปใช้รหัสผ่านกลางแล้ว · ${mailRes.message}`
        : 'กลับไปใช้รหัสผ่านกลางเรียบร้อยแล้ว', 4500);
      renderProfile();
    });
  }

  /* ---------- ตกแต่งหน้าตาระบบ (12 ธีม / 10 ชุดสำเร็จรูป / 6 ลวดลาย) ---------- */
  function renderLook() {
    const el = ViewsCore.renderShell('look', 'ตกแต่งหน้าตาระบบ');
    const look = ThemeEngine.getLook();
    const curTheme = APP_CONFIG.themes[look.theme] || APP_CONFIG.themes.red;
    const saturatedKeys = Object.keys(APP_CONFIG.themes).filter((k) => !APP_CONFIG.themes[k].pastel);
    const pastelKeys = Object.keys(APP_CONFIG.themes).filter((k) => APP_CONFIG.themes[k].pastel);
    const activePreset = (APP_CONFIG.presets.find((p) =>
      p.th === look.theme && p.pat === look.pat && p.size === look.size && p.radius === look.radius
    ) || {}).id;

    el.innerHTML = `
      <div class="card">
        <h2>ตกแต่งหน้าตาระบบ</h2>
        <p class="sub">ปรับหน้าตาระบบให้ถูกใจได้เลย มีผลทันทีและบันทึกเฉพาะเครื่องของท่าน</p>

        <h3 style="margin:18px 0 4px;font-size:15px">ชุดสำเร็จรูป</h3>
        <div class="lookgrid">
          ${APP_CONFIG.presets.map((p) => `
            <button class="lookcard ${activePreset === p.id ? 'on' : ''}" data-preset="${p.id}">
              <div class="pv"><i style="background:${p.pvBg};background-image:${p.pvImg};background-size:${p.pvSize || 'auto'}"></i><u></u></div>
              <div class="nm">${esc(p.name)}<span>${esc(p.desc)}</span></div>
            </button>
          `).join('')}
        </div>

        <h3 style="margin:22px 0 4px;font-size:15px">สีระบบ</h3>
        <div class="segrow">
          ${saturatedKeys.map((k) => `<button class="seg ${look.theme === k ? 'on' : ''}" data-th="${k}"><span style="display:inline-block;width:11px;height:11px;border-radius:50%;background:${APP_CONFIG.themes[k].dot};margin-right:7px;vertical-align:-1px"></span>${esc(APP_CONFIG.themes[k].name)}</button>`).join('')}
        </div>
        <p class="sub" style="margin:12px 0 4px">โทนพาสเทล</p>
        <div class="segrow">
          ${pastelKeys.map((k) => `<button class="seg ${look.theme === k ? 'on' : ''}" data-th="${k}"><span style="display:inline-block;width:11px;height:11px;border-radius:50%;background:${APP_CONFIG.themes[k].dot};margin-right:7px;vertical-align:-1px"></span>${esc(APP_CONFIG.themes[k].name)}</button>`).join('')}
        </div>

        <h3 style="margin:22px 0 4px;font-size:15px">ลวดลายพื้นหลัง</h3>
        <div class="lookgrid">
          ${APP_CONFIG.patterns.map((p) => `
            <button class="lookcard ${look.pat === p.id ? 'on' : ''}" data-pat="${p.id}">
              <div class="pv"><i style="background:${curTheme.dark};background-image:${p.pvImg};background-size:${p.pvSize}"></i><u></u></div>
              <div class="nm">${esc(p.name)}<span>${esc(p.desc)}</span></div>
            </button>
          `).join('')}
        </div>

        <h3 style="margin:22px 0 4px;font-size:15px">ขนาดตัวอักษร</h3>
        <div class="segrow">
          ${[['sm', 'เล็ก'], ['md', 'ปกติ'], ['lg', 'ใหญ่'], ['xl', 'ใหญ่พิเศษ']].map(([v, lb]) => `<button class="seg ${look.size === v ? 'on' : ''}" data-size="${v}">${lb}</button>`).join('')}
        </div>

        <h3 style="margin:22px 0 4px;font-size:15px">ความมนของมุม</h3>
        <div class="segrow">
          ${[['sq', 'มุมเหลี่ยม'], ['md', 'มุมปกติ'], ['lg', 'มุมมน']].map(([v, lb]) => `<button class="seg ${look.radius === v ? 'on' : ''}" data-radius="${v}">${lb}</button>`).join('')}
        </div>

        <h3 style="margin:22px 0 4px;font-size:15px">โหมดสีจอ</h3>
        <div class="segrow">
          ${[['auto', 'ตามเครื่อง'], ['light', 'สว่าง'], ['dark', 'มืด']].map(([v, lb]) => `<button class="seg ${look.mode === v ? 'on' : ''}" data-mode="${v}">${lb}</button>`).join('')}
        </div>

        <div style="margin-top:24px"><button class="btn ghost" id="rst"><i class="fa-solid fa-rotate-left"></i>กลับเป็นค่าเริ่มต้น</button></div>
      </div>

      <div class="card">
        <h2>โลโก้ / ตราโรงเรียน</h2>
        <p class="sub">โลโก้ที่อัปโหลดจะแสดงทั้งบนหน้าแรกเข้าสู่ระบบ แถบเมนูด้านข้าง แบนเนอร์แดชบอร์ด และหัวเอกสารรายงาน A4</p>
        <div class="logo-upload-box">
          <div class="logo-preview"><img id="lookLogoPrev" src="${esc(Store.loadDB().school.crestUrl)}" alt="โลโก้โรงเรียน"></div>
          <div class="logo-upload-meta">
            <b>อัปโหลดโลโก้โรงเรียนใหม่</b>
            <span>รองรับไฟล์ PNG (แนะนำพื้นหลังโปร่งใส), JPG, WebP หรือ SVG</span>
            <div class="logo-upload-acts">
              <label class="btn sm" style="cursor:pointer;margin:0"><i class="fa-solid fa-upload"></i>อัปโหลดโลโก้โรงเรียน
                <input type="file" id="lookLogoFile" accept="image/*" style="display:none">
              </label>
              <button type="button" class="btn ghost sm" id="lookLogoReset"><i class="fa-solid fa-rotate-left"></i>ใช้โลโก้เริ่มต้น</button>
            </div>
          </div>
        </div>
      </div>
    `;

    el.querySelectorAll('[data-preset]').forEach((b) => b.addEventListener('click', () => { ThemeEngine.applyPreset(b.dataset.preset); renderLook(); }));
    el.querySelectorAll('[data-th]').forEach((b) => b.addEventListener('click', () => { ThemeEngine.saveLook({ theme: b.dataset.th }); renderLook(); }));
    el.querySelectorAll('[data-pat]').forEach((b) => b.addEventListener('click', () => { ThemeEngine.saveLook({ pat: b.dataset.pat }); renderLook(); }));
    el.querySelectorAll('[data-size]').forEach((b) => b.addEventListener('click', () => { ThemeEngine.saveLook({ size: b.dataset.size }); renderLook(); }));
    el.querySelectorAll('[data-radius]').forEach((b) => b.addEventListener('click', () => { ThemeEngine.saveLook({ radius: b.dataset.radius }); renderLook(); }));
    el.querySelectorAll('[data-mode]').forEach((b) => b.addEventListener('click', () => { ThemeEngine.saveLook({ mode: b.dataset.mode }); renderLook(); }));
    document.getElementById('rst').addEventListener('click', () => { ThemeEngine.resetLook(); Utils.toast('รีเซ็ตหน้าตาระบบแล้ว'); renderLook(); });
    document.getElementById('lookLogoFile').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const dataUrl = f.type === 'image/svg+xml' ? await Utils.readFileAsDataURL(f) : await Utils.compressImageFile(f, 360);
      Store.mutate('saveSchool', { school: { crestUrl: dataUrl } });
      Utils.okPop();
      Utils.toast('อัปเดตโลโก้โรงเรียนเรียบร้อยแล้ว');
      renderLook();
    });
    document.getElementById('lookLogoReset').addEventListener('click', () => {
      Store.mutate('saveSchool', { school: { crestUrl: APP_CONFIG.school.crestUrl } });
      Utils.toast('กลับไปใช้โลโก้โรงเรียนเริ่มต้นแล้ว');
      renderLook();
    });
  }

  function openThemeModal() {
    const look = ThemeEngine.getLook();
    const db = Store.loadDB();
    const cards = Object.keys(APP_CONFIG.themes).map((k) => {
      const t = APP_CONFIG.themes[k];
      return `
        <button class="thcard ${look.theme === k ? 'on' : ''}" data-theme="${k}">
          <span class="tick"><i class="fa-solid fa-check"></i></span>
          <span class="sw" style="background:linear-gradient(135deg,${t.dark},${t.main} 62%,${t.soft})"></span>
          <span class="nm">${esc(t.name)}</span>
        </button>`;
    }).join('');

    Utils.openModal(`
      <h2 style="margin:0 0 4px;font-size:20px;font-weight:700">ตั้งค่าธีมสีและโลโก้โรงเรียน</h2>
      <p style="margin:0 0 16px;color:var(--ink-3);font-size:14.5px">เลือกสีธีมได้ตามใจชอบ และอัปโหลดโลโก้โรงเรียนเพื่อแสดงบนหน้าแรกเข้าสู่ระบบและหน้าแดชบอร์ด</p>
      <div class="thgrid">${cards}</div>

      <div class="logo-upload-box">
        <div class="logo-preview"><img id="modalLogoPrev" src="${esc(db.school.crestUrl)}" alt="โลโก้โรงเรียน"></div>
        <div class="logo-upload-meta">
          <b>โลโก้ของโรงเรียน</b>
          <span>อัปโหลดรูปโลโก้ (PNG/JPG/SVG) เพื่อนำไปแสดงยังหน้าแรกเข้าสู่ระบบ แถบเมนู และหน้าแดชบอร์ด</span>
          <div class="logo-upload-acts">
            <label class="btn sm" style="cursor:pointer;margin:0"><i class="fa-solid fa-upload"></i>อัปโหลดโลโก้โรงเรียน
              <input type="file" id="themeLogoInput" accept="image/*" style="display:none">
            </label>
            <button type="button" class="btn ghost sm" id="themeLogoReset"><i class="fa-solid fa-rotate-left"></i>ค่าเริ่มต้น</button>
          </div>
        </div>
      </div>

      <div style="margin-top:18px;display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap">
        <button class="btn ghost sm" id="moreLook"><i class="fa-solid fa-wand-magic-sparkles"></i>ตกแต่งเพิ่มเติม</button>
        <button class="btn sm" onclick="Utils.closeModal()">เสร็จแล้ว</button>
      </div>
    `, 'theme-sheet');

    document.querySelectorAll('.thcard').forEach((c) => c.addEventListener('click', () => {
      ThemeEngine.saveLook({ theme: c.dataset.theme });
      document.querySelectorAll('.thcard').forEach((x) => x.classList.toggle('on', x === c));
    }));

    function applyLogoEverywhere(url) {
      Store.mutate('saveSchool', { school: { crestUrl: url } });
      const prev = document.getElementById('modalLogoPrev');
      if (prev) prev.src = url;
      document.querySelectorAll('img[alt="ตราโรงเรียน"], img[alt="โลโก้โรงเรียน"]').forEach((im) => { im.src = url; im.style.display = ''; });
    }

    document.getElementById('themeLogoInput').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      const dataUrl = f.type === 'image/svg+xml' ? await Utils.readFileAsDataURL(f) : await Utils.compressImageFile(f, 360);
      applyLogoEverywhere(dataUrl);
      Utils.okPop();
      Utils.toast('อัปโหลดและแสดงโลโก้โรงเรียนเรียบร้อยแล้ว');
    });

    document.getElementById('themeLogoReset').addEventListener('click', () => {
      applyLogoEverywhere(APP_CONFIG.school.crestUrl);
      Utils.toast('กลับไปใช้โลโก้โรงเรียนเริ่มต้นแล้ว');
    });

    document.getElementById('moreLook').addEventListener('click', () => {
      Utils.closeModal();
      App.go('look');
    });
  }

  return { renderSettings, renderProfile, renderLook, openThemeModal };
})();
