/**
 * ============================================================================
 * js/utils.js — ฟังก์ชันช่วยเหลือ (วันที่ไทย, วันทำการ, ลายเซ็น, รูปภาพ, UI)
 * ============================================================================
 */
window.Utils = (function () {
  const THAI_MONTHS = [
    'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
    'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
  ];
  const THAI_DAYS = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'];

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function parseDate(iso) {
    if (!iso) return null;
    if (iso instanceof Date) return isNaN(iso) ? null : iso;
    const m = String(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    const d = new Date(iso);
    return isNaN(d) ? null : d;
  }

  function toISODate(d) {
    const dt = d instanceof Date ? d : new Date();
    const y = dt.getFullYear();
    const m = String(dt.getMonth() + 1).padStart(2, '0');
    const day = String(dt.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function thaiDateFull(iso) {
    const d = parseDate(iso);
    if (!d) return '-';
    return `${d.getDate()} ${THAI_MONTHS[d.getMonth()]} ${d.getFullYear() + 543}`;
  }

  function thaiDateParts(iso) {
    const d = parseDate(iso) || new Date();
    return {
      day: d.getDate(),
      month: THAI_MONTHS[d.getMonth()],
      monthNum: String(d.getMonth() + 1).padStart(2, '0'),
      yearBE: d.getFullYear() + 543,
      weekday: THAI_DAYS[d.getDay()]
    };
  }

  function thaiDateShort(iso) {
    const d = parseDate(iso);
    if (!d) return '-';
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yy = String(d.getFullYear() + 543).slice(-2);
    return `${dd}/${mm}/${yy}`;
  }

  function thaiDateTime(iso) {
    if (!iso) return '-';
    const d = new Date(iso);
    if (isNaN(d)) return String(iso);
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${d.getDate()} ${THAI_MONTHS[d.getMonth()]} ${d.getFullYear() + 543} ${hh}:${mi}`;
  }

  function greeting() {
    const h = new Date().getHours();
    if (h < 12) return 'สวัสดีตอนเช้า';
    if (h < 17) return 'สวัสดีตอนบ่าย';
    return 'สวัสดีตอนเย็น';
  }

  function todayChip() {
    const p = thaiDateParts(new Date());
    return `${p.day} ${p.month} ${p.yearBE} · วัน${p.weekday}`;
  }

  function calcBusinessDays(startIso, endIso) {
    const s = parseDate(startIso);
    const e = parseDate(endIso);
    if (!s || !e || e < s) return 0;
    let count = 0;
    const cur = new Date(s.getTime());
    while (cur <= e) {
      const wd = cur.getDay();
      if (wd !== 0 && wd !== 6) count++;
      cur.setDate(cur.getDate() + 1);
    }
    return count;
  }

  function calcHoursBetween(startTime, endTime, days) {
    if (!startTime || !endTime) return Math.max(1, days || 1) * 6;
    const [sh, sm] = startTime.split(':').map(Number);
    const [eh, em] = endTime.split(':').map(Number);
    let diff = ((eh * 60 + em) - (sh * 60 + sm)) / 60;
    if (diff > 5) diff -= 1; // หักพักกลางวัน 1 ชม.
    if (diff <= 0) diff = 6;
    return Math.round(diff * Math.max(1, days || 1) * 10) / 10;
  }

  function daysDiffFromToday(iso) {
    const target = parseDate(iso);
    if (!target) return 0;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((today - target) / 86400000);
  }

  function getInitial(name) {
    const cleaned = String(name || '').replace(/^(นาย|นางสาว|นาง|ว่าที่ร้อยตรี|ดร\.|ผอ\.|รองฯ)\s*/i, '').trim();
    return cleaned ? cleaned.charAt(0) : 'ค';
  }

  function toast(msg, ms) {
    const root = document.getElementById('toastRoot');
    if (!root) return;
    root.innerHTML = `<div class="toast" role="status">${esc(msg)}</div>`;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { root.innerHTML = ''; }, ms || 2800);
  }

  function okPop() {
    const el = document.createElement('div');
    el.className = 'okpop';
    el.innerHTML = '<i class="fa-solid fa-check"></i>';
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 620);
  }

  function openModal(html, extraClass) {
    const root = document.getElementById('modalRoot');
    if (!root) return;
    root.innerHTML = `
      <div class="modal-bg" id="activeModalBg">
        <div class="modal ${extraClass || ''}" role="dialog" aria-modal="true">
          ${html}
        </div>
      </div>`;
    const bg = document.getElementById('activeModalBg');
    bg.addEventListener('click', (e) => {
      if (e.target === bg) closeModal();
    });
  }

  function closeModal() {
    const root = document.getElementById('modalRoot');
    if (root) root.innerHTML = '';
  }

  /**
   * ระบบวาดลายเซ็นบน <canvas> พร้อมฟังก์ชันอัปโหลดภาพลายเซ็นและตัดพื้นหลังสีขาวอัตโนมัติ
   */
  function initSigPad(canvas, opts) {
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    const ratio = window.devicePixelRatio || 1;
    const w = canvas.width || 640;
    const h = canvas.height || 150;
    canvas.width = w * ratio;
    canvas.height = h * ratio;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#12264a';

    let drawing = false;
    let hasInk = false;

    function pos(e) {
      const r = canvas.getBoundingClientRect();
      const t = e.touches ? e.touches[0] : e;
      return {
        x: (t.clientX - r.left) * (w / r.width),
        y: (t.clientY - r.top) * (h / r.height)
      };
    }

    function start(e) {
      e.preventDefault();
      drawing = true;
      const p = pos(e);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      hasInk = true;
    }
    function move(e) {
      if (!drawing) return;
      e.preventDefault();
      const p = pos(e);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    function end() { drawing = false; }

    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    window.addEventListener('mouseup', end);
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    canvas.addEventListener('touchend', end);

    const api = {
      clear() {
        ctx.clearRect(0, 0, w, h);
        hasInk = false;
      },
      isEmpty() { return !hasInk; },
      toDataURL() { return hasInk ? canvas.toDataURL('image/png') : ''; },
      loadDataURL(url) {
        if (!url) return;
        const img = new Image();
        img.onload = () => {
          ctx.clearRect(0, 0, w, h);
          const scale = Math.min((w - 16) / img.width, (h - 12) / img.height, 1);
          const dw = img.width * scale;
          const dh = img.height * scale;
          ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
          hasInk = true;
        };
        img.src = url;
      },
      loadImageFileRemoveWhiteBg(file) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          const img = new Image();
          img.onload = () => {
            const tmp = document.createElement('canvas');
            tmp.width = img.width;
            tmp.height = img.height;
            const tctx = tmp.getContext('2d');
            tctx.drawImage(img, 0, 0);
            const idata = tctx.getImageData(0, 0, tmp.width, tmp.height);
            const d = idata.data;
            for (let i = 0; i < d.length; i += 4) {
              if (d[i] > 215 && d[i + 1] > 215 && d[i + 2] > 215) d[i + 3] = 0;
            }
            tctx.putImageData(idata, 0, 0);
            api.loadDataURL(tmp.toDataURL('image/png'));
          };
          img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
      }
    };

    if (opts && opts.initialDataUrl) api.loadDataURL(opts.initialDataUrl);
    return api;
  }

  function readFileAsDataURL(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = reject;
      r.readAsDataURL(file);
    });
  }

  function compressImageFile(file, maxW) {
    return readFileAsDataURL(file).then((dataUrl) => new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const mw = maxW || 960;
        const scale = img.width > mw ? mw / img.width : 1;
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * scale);
        c.height = Math.round(img.height * scale);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        resolve(c.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    }));
  }

  /**
   * แอนิเมชันพื้นหลังเทคโนโลยี (Neural / Constellation Network Nodes) บน <canvas>
   * ทำงานลื่น 60fps โต้ตอบกับเมาส์ และหยุดอัตโนมัติเมื่อ element ถูกลบออกจาก DOM
   */
  function startTechBgAnimation(canvas, opts) {
    if (!canvas || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    const ctx = canvas.getContext('2d');
    const cfg = Object.assign({ count: 44, speed: 0.42, linkDist: 145, color: '255,255,255' }, opts || {});
    let width = 0, height = 0, rafId = 0;
    const mouse = { x: -9999, y: -9999 };
    const nodes = [];

    function resize() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    resize();
    for (let i = 0; i < cfg.count; i++) {
      nodes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * cfg.speed * 2,
        vy: (Math.random() - 0.5) * cfg.speed * 2,
        r: 1.8 + Math.random() * 2.4,
        pulse: Math.random() * Math.PI * 2
      });
    }

    const parent = canvas.parentElement;
    function onMove(e) {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    }
    function onLeave() { mouse.x = -9999; mouse.y = -9999; }
    if (parent) {
      parent.addEventListener('mousemove', onMove);
      parent.addEventListener('mouseleave', onLeave);
    }
    window.addEventListener('resize', resize);

    function frame() {
      if (!document.body.contains(canvas)) {
        window.removeEventListener('resize', resize);
        if (parent) {
          parent.removeEventListener('mousemove', onMove);
          parent.removeEventListener('mouseleave', onLeave);
        }
        cancelAnimationFrame(rafId);
        return;
      }
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        n.x += n.vx;
        n.y += n.vy;
        n.pulse += 0.03;
        if (n.x < 0 || n.x > width) n.vx *= -1;
        if (n.y < 0 || n.y > height) n.vy *= -1;

        for (let j = i + 1; j < nodes.length; j++) {
          const m = nodes[j];
          const dx = n.x - m.x, dy = n.y - m.y;
          const dist = Math.hypot(dx, dy);
          if (dist < cfg.linkDist) {
            const alpha = (1 - dist / cfg.linkDist) * 0.28;
            ctx.strokeStyle = `rgba(${cfg.color},${alpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(n.x, n.y);
            ctx.lineTo(m.x, m.y);
            ctx.stroke();
          }
        }

        // เชื่อมเส้นตอบสนองกับตำแหน่งเมาส์
        const md = Math.hypot(n.x - mouse.x, n.y - mouse.y);
        if (md < cfg.linkDist * 1.2) {
          const ma = (1 - md / (cfg.linkDist * 1.2)) * 0.5;
          ctx.strokeStyle = `rgba(${cfg.color},${ma.toFixed(3)})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(n.x, n.y);
          ctx.lineTo(mouse.x, mouse.y);
          ctx.stroke();
        }

        const glowR = n.r + Math.sin(n.pulse) * 0.65;
        ctx.fillStyle = `rgba(${cfg.color},${(0.45 + Math.sin(n.pulse) * 0.25).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, Math.max(1, glowR), 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = requestAnimationFrame(frame);
    }
    rafId = requestAnimationFrame(frame);
  }

  /**
   * อ่านไฟล์ .csv (รองรับ UTF-8 BOM และเครื่องหมายคำพูด) เป็น array of objects
   */
  function parseCsvText(text) {
    const clean = String(text || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [], cell = '', inQuotes = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i], nxt = clean[i + 1];
      if (inQuotes) {
        if (ch === '"' && nxt === '"') { cell += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else cell += ch;
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ',') { row.push(cell.trim()); cell = ''; }
        else if (ch === '\r' && nxt === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; i++; }
        else if (ch === '\n' || ch === '\r') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
        else cell += ch;
      }
    }
    if (cell.length || row.length) { row.push(cell.trim()); rows.push(row); }
    const nonEmpty = rows.filter((r) => r.some((c) => c !== ''));
    if (nonEmpty.length < 2) return [];
    const headers = nonEmpty[0];
    return nonEmpty.slice(1).map((r) => {
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = r[idx] || ''; });
      return obj;
    });
  }

  /**
   * อ่านไฟล์ .xlsx / .xls / .csv เพื่อนำเข้าข้อมูลครู
   */
  async function parseSpreadsheetFile(file) {
    const name = String(file.name || '').toLowerCase();
    if (name.endsWith('.csv') || name.endsWith('.txt')) {
      const text = await file.text();
      return parseCsvText(text);
    }
    if (typeof window.XLSX !== 'undefined') {
      const buf = await file.arrayBuffer();
      const wb = window.XLSX.read(buf, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      return window.XLSX.utils.sheet_to_json(firstSheet, { defval: '' });
    }
    throw new Error('ไม่สามารถอ่านไฟล์ Excel ได้ (กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ต หรือบันทึกเป็นไฟล์ .csv)');
  }

  /**
   * ดาวน์โหลดไฟล์ต้นแบบ CSV สำหรับนำเข้าข้อมูลครู (รองรับภาษาไทยใน Excel ทันที)
   */
  function downloadTeacherTemplateCsv() {
    const lines = [
      'ชื่อ-สกุล,ตำแหน่ง,วิทยฐานะ,กลุ่มสาระการเรียนรู้,อีเมล,เบอร์โทรศัพท์',
      'นายสมชาย พัฒนาการ,ครู,ชำนาญการ,วิทยาศาสตร์และเทคโนโลยี,somchai@sswk.ac.th,081-000-1111',
      'นางสาวสุดา ใจดี,ครูผู้ช่วย,ไม่มีวิทยฐานะ,ภาษาอังกฤษ,suda@sswk.ac.th,082-000-2222'
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'template_import_teachers_sswk.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  function dataUrlToBlobUrl(dataUrl) {
    try {
      const parts = String(dataUrl).split(',');
      const mime = (parts[0].match(/:(.*?);/) || [])[1] || 'application/octet-stream';
      const bin = atob(parts[1]);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return URL.createObjectURL(new Blob([arr], { type: mime }));
    } catch (_) {
      return '';
    }
  }

  return {
    esc, uid, parseDate, toISODate,
    thaiDateFull, thaiDateParts, thaiDateShort, thaiDateTime,
    greeting, todayChip, calcBusinessDays, calcHoursBetween, daysDiffFromToday,
    getInitial, toast, okPop, openModal, closeModal,
    initSigPad, readFileAsDataURL, compressImageFile,
    startTechBgAnimation, parseCsvText, parseSpreadsheetFile, downloadTeacherTemplateCsv, dataUrlToBlobUrl
  };
})();
