/**
 * ============================================================================
 * js/config.js — ศูนย์กลางการตั้งค่าระบบกลุ่มบริหารงานวิชาการ
 * ============================================================================
 * แก้ไขข้อมูลพื้นฐาน กลุ่มสาระฯ บทบาท แท็บเริ่มต้น ธีมสี ได้ที่นี่
 * หรือปรับแต่งได้ทันทีผ่านเมนู "ตั้งค่าระบบ (แอดมิน)" บนหน้าเว็บแอป
 */
window.APP_CONFIG = {
  // ข้อมูลพื้นฐานสถานศึกษา (กลุ่มบริหารงานวิชาการ — พร้อมใช้งานจริง)
  school: {
    name: 'โรงเรียนสุรศักดิ์วิทยาคม',
    department: 'กลุ่มบริหารงานวิชาการ',
    affiliation: 'สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาชลบุรี ระยอง',
    crestUrl: 'assets/crest.png',
    subtitle: 'ระบบบริหารงานวิชาการออนไลน์ · ส่งแผนการสอน โครงการสอน ปพ.5/ปพ.6 ข้อสอบ วิจัยในชั้นเรียน PLC และจัดเก็บไฟล์อัตโนมัติลง Google Drive',
    footerText: 'พัฒนาโดย นายศักรินทร์ ปีเถาะ ครูโรงเรียนสุรศักดิ์วิทยาคม สำนักงานเขตพื้นที่การศึกษามัธยมศึกษาชลบุรี ระยอง',
    directorName: '',
    directorTitle: 'ผู้อำนวยการโรงเรียนสุรศักดิ์วิทยาคม',
    deputyName: '',
    deputyTitle: 'รองผู้อำนวยการกลุ่มบริหารงานวิชาการ',
    academicHeadName: '',
    defaultPasscode: 'sswk1234',
    calendarUrl: 'https://script.google.com/macros/s/AKfycbyySVamH0XoHYTaxkhcPXyHbNq5ePyszgVG4bLUGxqyLc3BStxD-UetHPyGaBMJGhYl/exec'
  },

  // การตั้งค่า Google Drive เริ่มต้น (แอดมินแก้ไขได้ในแท็บตั้งค่า)
  defaultDrive: {
    enabled: true,
    rootFolderId: '',
    rootFolderName: 'เอกสารกลุ่มบริหารงานวิชาการ_SSWK',
    gasWebAppUrl: 'https://script.google.com/macros/s/AKfycbwMKJojf8w9TbuYdydrHzC2vqZbh8TFFRM_cxJH5Rv3BB1GtEv5A8fWq4WNupKhFKxO/exec',
    autoSubfolderByTerm: true,
    autoSubfolderByTab: true,
    autoSubfolderBySubject: true,
    maxFileSizeMB: 10
  },

  // การตั้งค่าอีเมลแจ้งเตือนอัตโนมัติ (ส่งไปยังอีเมลองค์กรที่แอดมินลงทะเบียนไว้)
  defaultEmail: {
    enabled: true,
    notifyOnSubmit: true,
    notifyOnStatusChange: true,
    orgDomain: 'sswk.ac.th',
    strictOrgDomain: true,
    senderName: 'ระบบกลุ่มบริหารงานวิชาการ โรงเรียนสุรศักดิ์วิทยาคม'
  },

  // ปีการศึกษา / ภาคเรียน
  defaultTerm: '2/2569',
  terms: [
    { id: '2/2569', label: 'ภาคเรียนที่ 2 ปีการศึกษา 2569', short: 'ภาคเรียนที่ 2/2569 · พ.ย. 69 – มี.ค. 70' },
    { id: '1/2569', label: 'ภาคเรียนที่ 1 ปีการศึกษา 2569', short: 'ภาคเรียนที่ 1/2569 · พ.ค. 69 – ต.ค. 69' },
    { id: '1/2570', label: 'ภาคเรียนที่ 1 ปีการศึกษา 2570', short: 'ภาคเรียนที่ 1/2570 · พ.ค. 70 – ต.ค. 70' }
  ],

  // กลุ่มสาระการเรียนรู้และงาน
  subjectGroups: [
    'วิทยาศาสตร์และเทคโนโลยี',
    'คณิตศาสตร์',
    'ภาษาไทย',
    'ภาษาต่างประเทศ',
    'สังคมศึกษา ศาสนา และวัฒนธรรม',
    'สุขศึกษาและพลศึกษา',
    'ศิลปะ',
    'การงานอาชีพ',
    'กิจกรรมพัฒนาผู้เรียน / แนะแนว',
    'ผู้บริหารสถานศึกษา / งานวิชาการ'
  ],

  gradeLevels: ['ม.1', 'ม.2', 'ม.3', 'ม.4', 'ม.5', 'ม.6', 'ทุกระดับชั้น'],

  positions: [
    'ครู',
    'ครูผู้ช่วย',
    'หัวหน้ากลุ่มสาระการเรียนรู้',
    'หัวหน้างานวิชาการ',
    'รองผู้อำนวยการสถานศึกษา',
    'ผู้อำนวยการสถานศึกษา',
    'เจ้าหน้าที่งานวิชาการ'
  ],

  ranks: ['ไม่มีวิทยฐานะ', 'ชำนาญการ', 'ชำนาญการพิเศษ', 'เชี่ยวชาญ', 'เชี่ยวชาญพิเศษ'],

  // สิทธิ์การใช้งานในระบบ (ทุกคนมีสิทธิ์ teacher เป็นพื้นฐาน และแอดมินกำหนดสิทธิ์เพิ่มเติมให้ได้)
  roles: [
    { id: 'teacher',       label: 'ครู',                    short: 'ครู',             desc: 'ส่งเอกสารวิชาการทุกหัวข้อ ติดตามผลตรวจ และดูสถิติของตนเอง', icon: 'fa-chalkboard-user', tone: 'r-mint',   base: true },
    { id: 'head_subject',  label: 'หัวหน้ากลุ่มสาระการเรียนรู้', short: 'หน.กลุ่มสาระฯ', desc: 'ตรวจรับรองเอกสารของครูในกลุ่มสาระการเรียนรู้ที่รับผิดชอบ', icon: 'fa-users-gear',      tone: 'r-sky',    base: false },
    { id: 'head_academic', label: 'หัวหน้างานวิชาการ',       short: 'หน.วิชาการ',      desc: 'ตรวจกลั่นกรองเอกสารวิชาการและติดตามภาพรวมทั้งโรงเรียน',      icon: 'fa-book-open-reader', tone: 'r-gold',  base: false },
    { id: 'deputy',        label: 'รองผู้อำนวยการ',          short: 'รอง ผอ.',         desc: 'พิจารณาและลงความเห็นเสนอผู้อำนวยการกลุ่มบริหารงานวิชาการ',   icon: 'fa-user-tie',        tone: 'r-violet', base: false },
    { id: 'director',      label: 'ผู้อำนวยการ',             short: 'ผู้อำนวยการ',     desc: 'ลงนามอนุมัติเอกสารวิชาการและดูรายงานสรุปทั้งโรงเรียน',       icon: 'fa-crown',           tone: 'r-rose',   base: false },
    { id: 'admin',         label: 'ผู้ดูแลระบบ (แอดมิน)',     short: 'แอดมิน',          desc: 'เพิ่ม-ลบแท็บ แก้ไขข้อมูลเว็บ ตั้งค่า Drive และกำหนดสิทธิ์ผู้ใช้ทุกคน', icon: 'fa-user-shield', tone: 'r-rose', base: false }
  ],

  // แท็บเอกสารวิชาการเริ่มต้น (แอดมินเพิ่ม ลบ แก้ไข และจัดหมวดได้อิสระในเมนูตั้งค่า)
  defaultTabs: [
    {
      id: 'tab_lesson_plan',
      group: 'งานหลักสูตรและการจัดการเรียนรู้',
      title: 'แผนการจัดการเรียนรู้',
      icon: 'fa-book-open',
      tone: 'sky',
      description: 'ส่งแผนการจัดการเรียนรู้รายวิชาที่รับผิดชอบ (PDF / Word) เพื่อให้หัวหน้ากลุ่มสาระฯ และฝ่ายวิชาการตรวจสอบ',
      driveSubfolder: '01_แผนการจัดการเรียนรู้',
      driveFolderId: '',
      acceptTypes: '.pdf,.doc,.docx',
      dueDate: '2026-11-30',
      requireApproval: true,
      enabled: true
    },
    {
      id: 'tab_syllabus',
      group: 'งานหลักสูตรและการจัดการเรียนรู้',
      title: 'โครงการสอนและโครงสร้างรายวิชา',
      icon: 'fa-list-check',
      tone: 'sky',
      description: 'ส่งคำอธิบายรายวิชา โครงสร้างรายวิชา และกำหนดการสอนประจำภาคเรียน',
      driveSubfolder: '02_โครงการสอนและโครงสร้างรายวิชา',
      driveFolderId: '',
      acceptTypes: '.pdf,.doc,.docx',
      dueDate: '2026-11-20',
      requireApproval: true,
      enabled: true
    },
    {
      id: 'tab_media',
      group: 'งานหลักสูตรและการจัดการเรียนรู้',
      title: 'สื่อนวัตกรรมและเทคโนโลยีการสอน',
      icon: 'fa-laptop-code',
      tone: 'mint',
      description: 'ส่งรายงานการใช้สื่อนวัตกรรม สื่อดิจิทัล หรือเอกสารประกอบการสอน (PDF / ภาพ / ลิงก์)',
      driveSubfolder: '03_สื่อนวัตกรรมและเทคโนโลยีการสอน',
      driveFolderId: '',
      acceptTypes: '.pdf,.ppt,.pptx,.jpg,.jpeg,.png',
      dueDate: '2027-02-15',
      requireApproval: true,
      enabled: true
    },
    {
      id: 'tab_grade_report',
      group: 'งานวัดผลและประเมินผล',
      title: 'แบบรายงานผลการเรียน (ปพ.5 / ปพ.6)',
      icon: 'fa-file-excel',
      tone: 'gold',
      description: 'ส่งแบบบันทึกผลการพัฒนาคุณภาพผู้เรียน (ปพ.5) และรายงานผลสัมฤทธิ์ทางการเรียนประจำภาคเรียน',
      driveSubfolder: '04_แบบรายงานผลการเรียน_ปพ5',
      driveFolderId: '',
      acceptTypes: '.pdf,.xls,.xlsx',
      dueDate: '2027-03-10',
      requireApproval: true,
      enabled: true
    },
    {
      id: 'tab_exam',
      group: 'งานวัดผลและประเมินผล',
      title: 'ข้อสอบและตารางวิเคราะห์ข้อสอบ',
      icon: 'fa-file-circle-question',
      tone: 'gold',
      description: 'ส่งต้นฉบับข้อสอบกลางภาค/ปลายภาค พร้อมตารางวิเคราะห์ข้อสอบตามตัวชี้วัด',
      driveSubfolder: '05_ข้อสอบและตารางวิเคราะห์ข้อสอบ',
      driveFolderId: '',
      acceptTypes: '.pdf,.doc,.docx',
      dueDate: '2027-02-05',
      requireApproval: true,
      enabled: true
    },
    {
      id: 'tab_research',
      group: 'งานวิจัยและนิเทศการสอน',
      title: 'วิจัยในชั้นเรียน',
      icon: 'fa-microscope',
      tone: 'rose',
      description: 'ส่งรายงานการวิจัยในชั้นเรียนเพื่อพัฒนาและแก้ปัญหาผู้เรียนอย่างเป็นระบบ',
      driveSubfolder: '06_วิจัยในชั้นเรียน',
      driveFolderId: '',
      acceptTypes: '.pdf,.doc,.docx',
      dueDate: '2027-03-15',
      requireApproval: true,
      enabled: true
    },
    {
      id: 'tab_supervision',
      group: 'งานวิจัยและนิเทศการสอน',
      title: 'บันทึกหลังสอนและนิเทศการสอน',
      icon: 'fa-chalkboard-user',
      tone: 'rose',
      description: 'ส่งบันทึกผลหลังการจัดการเรียนรู้และแบบบันทึกการนิเทศติดตามการสอน',
      driveSubfolder: '07_บันทึกหลังสอนและนิเทศการสอน',
      driveFolderId: '',
      acceptTypes: '.pdf,.doc,.docx,.jpg,.jpeg,.png',
      dueDate: '2027-03-12',
      requireApproval: true,
      enabled: true
    },
    {
      id: 'tab_plc',
      group: 'งานวิจัยและนิเทศการสอน',
      title: 'ชุมชนแห่งการเรียนรู้ทางวิชาชีพ (PLC)',
      icon: 'fa-people-group',
      tone: 'violet',
      description: 'ส่งบันทึกกิจกรรม PLC รายกลุ่มสาระการเรียนรู้ พร้อมภาพกิจกรรมและสรุปผล',
      driveSubfolder: '08_บันทึกกิจกรรม_PLC',
      driveFolderId: '',
      acceptTypes: '.pdf,.doc,.docx,.jpg,.jpeg,.png',
      dueDate: '2027-03-18',
      requireApproval: true,
      enabled: true
    }
  ],

  // ไอคอนสำหรับเลือกตอนเพิ่ม/แก้ไขแท็บ
  iconChoices: [
    'fa-book-open', 'fa-list-check', 'fa-laptop-code', 'fa-file-excel', 'fa-file-circle-question',
    'fa-microscope', 'fa-chalkboard-user', 'fa-people-group', 'fa-graduation-cap', 'fa-folder-open',
    'fa-file-pdf', 'fa-clipboard-check', 'fa-award', 'fa-chart-line', 'fa-lightbulb', 'fa-school'
  ],
  toneChoices: [
    { id: 'sky', label: 'ฟ้า' },
    { id: 'mint', label: 'เขียวมิ้นต์' },
    { id: 'gold', label: 'ทอง' },
    { id: 'rose', label: 'ชมพูกุหลาบ' },
    { id: 'violet', label: 'ม่วง' },
    { id: 'peach', label: 'ส้มพีช' },
    { id: 'slate', label: 'เทา' }
  ],

  // ธีมสีทั้ง 12 แบบ
  themes: {
    red:      { name: 'แดงประจำโรงเรียน', pastel: false, main: '#A32B2B', dark: '#7C1F1F', soft: '#FBECEC', dm: '#E58C8C', dd: '#F3B3B3', ds: '#331819', dot: '#A32B2B' },
    maroon:   { name: 'แดงเลือดหมู',       pastel: false, main: '#7B1E2B', dark: '#5C1520', soft: '#F9EAEC', dm: '#DF8A96', dd: '#EFB2BA', ds: '#2D1418', dot: '#7B1E2B' },
    green:    { name: 'เขียวหัวเป็ด',      pastel: false, main: '#1F5D50', dark: '#164137', soft: '#E7F0ED', dm: '#5FB5A0', dd: '#8FD3C1', ds: '#18302A', dot: '#1F5D50' },
    blue:     { name: 'น้ำเงิน',           pastel: false, main: '#1E4E8C', dark: '#153A69', soft: '#E8EFF8', dm: '#7FAEE6', dd: '#ABCBE8', ds: '#152538', dot: '#1E4E8C' },
    purple:   { name: 'ม่วง',              pastel: false, main: '#5B3A86', dark: '#432A64', soft: '#F0EAF8', dm: '#AE90DB', dd: '#C9B3EB', ds: '#241933', dot: '#5B3A86' },
    brown:    { name: 'น้ำตาลทอง',         pastel: false, main: '#8A5A1E', dark: '#674214', soft: '#F8F0E2', dm: '#D7A86A', dd: '#E8C594', ds: '#2D2112', dot: '#8A5A1E' },
    pk_rose:  { name: 'ชมพูกุหลาบ',        pastel: true,  main: '#C9798F', dark: '#F7DCE3', soft: '#FDF2F5', dm: '#E7A3B5', dd: '#3A232A', ds: '#2F1B22', dot: '#F2B8C6' },
    pk_sky:   { name: 'ฟ้าใส',             pastel: true,  main: '#5E8FB5', dark: '#DCEAF6', soft: '#F2F8FC', dm: '#8DBCE0', dd: '#1C2C3A', ds: '#172531', dot: '#A8CCE8' },
    pk_mint:  { name: 'เขียวมิ้นต์',        pastel: true,  main: '#4E9079', dark: '#DAF0E7', soft: '#F1FAF6', dm: '#7FC2A9', dd: '#192F28', ds: '#152822', dot: '#A6D9C4' },
    pk_lav:   { name: 'ม่วงลาเวนเดอร์',     pastel: true,  main: '#7A68A6', dark: '#E6E0F5', soft: '#F6F3FC', dm: '#B0A0DB', dd: '#252038', ds: '#1F1B30', dot: '#C3B6E4' },
    pk_peach: { name: 'พีช',               pastel: true,  main: '#C88055', dark: '#FBE6D5', soft: '#FEF6EF', dm: '#E6A780', dd: '#38251A', ds: '#2F1F16', dot: '#F5C7A3' },
    pk_butter:{ name: 'เหลืองครีม',        pastel: true,  main: '#B3903D', dark: '#FAF0D1', soft: '#FEFBF0', dm: '#DEC073', dd: '#352D18', ds: '#2B2413', dot: '#EFD79B' }
  },

  presets: [
    { id: 'official', name: 'ทางการ',          desc: 'แดงประจำโรงเรียน เรียบ ๆ',     th: 'red',      pat: 'none',  size: 'md', radius: 'md', pvBg: '#7C1F1F', pvImg: 'none' },
    { id: 'easyread', name: 'อ่านสบายตา',       desc: 'ตัวใหญ่ มุมมน น้ำเงิน',         th: 'blue',     pat: 'none',  size: 'lg', radius: 'lg', pvBg: '#153A69', pvImg: 'none' },
    { id: 'fresh',    name: 'สดใส',            desc: 'เขียว ลายจุด มุมมน',            th: 'green',    pat: 'dots',  size: 'md', radius: 'lg', pvBg: '#164137', pvImg: 'radial-gradient(rgba(255,255,255,.3) 1.2px,transparent 1.2px)', pvSize: '9px 9px' },
    { id: 'elegant',  name: 'เรียบหรู',         desc: 'ม่วง ไล่เฉดแสง มุมเหลี่ยม',     th: 'purple',   pat: 'fade',  size: 'md', radius: 'sq', pvBg: '#432A64', pvImg: 'linear-gradient(170deg,rgba(255,255,255,.4),transparent 65%)' },
    { id: 'warm',     name: 'อบอุ่น',           desc: 'น้ำตาลทอง ลายทแยง',            th: 'brown',    pat: 'diag',  size: 'md', radius: 'md', pvBg: '#674214', pvImg: 'repeating-linear-gradient(45deg,rgba(255,255,255,.2) 0 2px,transparent 2px 8px)' },
    { id: 'classic',  name: 'คลาสสิก',          desc: 'เลือดหมู ลายตาราง',            th: 'maroon',   pat: 'grid',  size: 'md', radius: 'md', pvBg: '#5C1520', pvImg: 'linear-gradient(rgba(255,255,255,.2) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.2) 1px,transparent 1px)', pvSize: '11px 11px' },
    { id: 'ps_rose',  name: 'พาสเทลหวาน',       desc: 'ชมพูกุหลาบ ลายจุด มุมมน',      th: 'pk_rose',  pat: 'dots',  size: 'md', radius: 'lg', pvBg: '#F7DCE3', pvImg: 'radial-gradient(rgba(255,255,255,.3) 1.2px,transparent 1.2px)', pvSize: '9px 9px' },
    { id: 'ps_sky',   name: 'พาสเทลสดชื่น',     desc: 'ฟ้าใส ไล่เฉดแสง มุมมน',        th: 'pk_sky',   pat: 'fade',  size: 'md', radius: 'lg', pvBg: '#DCEAF6', pvImg: 'linear-gradient(170deg,rgba(255,255,255,.4),transparent 65%)' },
    { id: 'ps_mint',  name: 'พาสเทลมิ้นต์',     desc: 'เขียวมิ้นต์ เรียบ ตัวใหญ่',     th: 'pk_mint',  pat: 'none',  size: 'lg', radius: 'md', pvBg: '#DAF0E7', pvImg: 'none' },
    { id: 'ps_lav',   name: 'พาสเทลลาเวนเดอร์', desc: 'ม่วงอ่อน ลายทแยง มุมมน',       th: 'pk_lav',   pat: 'diag',  size: 'md', radius: 'lg', pvBg: '#E6E0F5', pvImg: 'repeating-linear-gradient(45deg,rgba(255,255,255,.2) 0 2px,transparent 2px 8px)' }
  ],

  patterns: [
    { id: 'none',  name: 'เรียบ',       desc: 'ไม่มีลวดลาย',         pvImg: 'none', pvSize: 'auto' },
    { id: 'dots',  name: 'ลายจุด',      desc: 'จุดเล็กกระจาย',       pvImg: 'radial-gradient(rgba(255,255,255,.3) 1.2px,transparent 1.2px)', pvSize: '9px 9px' },
    { id: 'lines', name: 'ลายทางนอน',   desc: 'เส้นบาง ๆ แนวนอน',    pvImg: 'repeating-linear-gradient(180deg,rgba(255,255,255,.18) 0 1px,transparent 1px 7px)', pvSize: 'auto' },
    { id: 'diag',  name: 'ลายทแยง',     desc: 'เส้นเฉียง 45 องศา',   pvImg: 'repeating-linear-gradient(45deg,rgba(255,255,255,.2) 0 2px,transparent 2px 8px)', pvSize: 'auto' },
    { id: 'grid',  name: 'ลายตาราง',    desc: 'ตารางสี่เหลี่ยม',       pvImg: 'linear-gradient(rgba(255,255,255,.2) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.2) 1px,transparent 1px)', pvSize: '11px 11px' },
    { id: 'fade',  name: 'ไล่เฉดแสง',   desc: 'แสงนวลจากมุมบน',      pvImg: 'linear-gradient(170deg,rgba(255,255,255,.4),transparent 65%)', pvSize: 'auto' }
  ]
};
