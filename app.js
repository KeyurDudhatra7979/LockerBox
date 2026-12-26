/* ==========================================================================
   LockerBox — Smart Campus Digital Locker Management System
   Final-semester college project (HTML + CSS + Vanilla JS + localStorage)
   Sections:
     1. Constants & small helpers
     2. Demo database (seed) + storage + password hashing
     3. Shared UI (toast, modal, notifications, QR, CSV, PDF, timers)
     4. Login / register / forgot password
     5. Student screens (Home, Lockers, Wall, Booking, My Bookings, Payments, Profile)
     6. Admin screens (Dashboard, Students, Lockers, Zones, Bookings, Payments, Complaints, Reports, Settings)
     7. Event wiring & startup
   ========================================================================== */
(function () {
  'use strict';

  /* -------------------- 1. CONSTANTS & HELPERS -------------------- */
  const DB_KEY = 'lockerbox_college_v1';
  const SESSION_KEY = 'lockerbox_session_v1';
  const THEME_KEY = 'lockerbox_theme_v1';
  const ZONE_ICONS = {
    book: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H20v17.5H6.5A2.5 2.5 0 0 0 4 22V4.5Z"/><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20M8 6.5h8M8 10h6"/></svg>',
    building: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18M5 21V4a1 1 0 0 1 1-1h8a1 1 0 0 1 1 1v17M15 9h4a1 1 0 0 1 1 1v11M8 7h2M8 11h2M8 15h2M17 13h1M17 17h1"/></svg>',
    sport: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 7.5v9M17.5 7.5v9M3.5 9v6M20.5 9v6M6.5 12h11M9 4.5v15M15 4.5v15"/></svg>',
    cup: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8ZM17 9h2a2.5 2.5 0 0 1 0 5h-2M7 3v2M11 3v2M15 3v2"/></svg>',
    bed: '<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18V7M3 13h18v5M21 18v-4a2 2 0 0 0-2-2h-5v3M7 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z"/><path d="M2 18h20"/></svg>'
  };
  const KEY_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="8" cy="15" r="4"/><path d="m11 12 9-9M17 6l2 2M14.5 8.5l2 2"/></svg>';
  const SIZE_PATTERN = ['Small', 'Small', 'Small', 'Small', 'Medium', 'Medium', 'Medium', 'Large', 'Large', 'Large'];
  const PAYMENT_METHODS = ['UPI', 'Debit Card', 'Credit Card', 'Cash at Counter'];
  const COMPLAINT_TYPES = ['Locker not opening', 'Damaged locker', 'Payment issue', 'Booking issue', 'Other'];

  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const rupee = (n) => '₹' + Math.round(Number(n || 0));
  const nowIso = () => new Date().toISOString();
  const minsBetween = (a, b) => Math.round((new Date(b || Date.now()) - new Date(a)) / 60000);
  const hoursUsed = (b, end) => Math.max(1, Math.ceil(minsBetween(b, end) / 60));
  const fmtTime = (iso) => {
    if (!iso) return '—';
    const d = new Date(iso);
    return isNaN(d.getTime()) ? '—' : d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  };
  const fmtClock = (ms) => {
    const s = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return (h ? String(h).padStart(2, '0') + ':' : '') + String(m).padStart(2, '0') + ':' + String(sec).padStart(2, '0');
  };
  function randDigits(len) {
    let out = '';
    if (window.crypto && window.crypto.getRandomValues) {
      const arr = new Uint32Array(len);
      window.crypto.getRandomValues(arr);
      for (let i = 0; i < len; i++) out += String(arr[i] % 10);
    } else {
      for (let i = 0; i < len; i++) out += String(Math.floor(Math.random() * 10));
    }
    return out;
  }
  const genPin = () => String(1000 + (parseInt(randDigits(4), 10) % 9000));
  const genOtp = () => randDigits(6);
  const uid = (prefix) => prefix + '-' + Date.now().toString(36).toUpperCase() + randDigits(3);

  /* Password hashing with Web Crypto API (SHA-256 + salt).
     Fallback keeps the project usable if opened directly as a file:// URL. */
  async function hashPassword(password, salt) {
    const input = salt + '::' + password;
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
      const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
      return 'sha256:' + Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 2166136261;
    for (let i = 0; i < input.length; i++) { h ^= input.charCodeAt(i); h = Math.imul(h, 16777619); }
    return 'simple:' + (h >>> 0).toString(16);
  }
  async function verifyPassword(password, salt, storedHash) {
    return (await hashPassword(password, salt)) === storedHash;
  }

  /* -------------------- 2. DATABASE & SEED DATA -------------------- */
  let db = null;
  let session = null;
  const ui = {
    studentScreen: 'auth', authRole: 'student', authMode: 'login',
    adminScreen: 'dashboard',
    wallZoneId: null, sizeFilter: 'All', availFilter: 'All', lockerQuery: '',
    bookingTab: 'Active',
    adminSearch: '',
    adminFilters: { lockerZone: 'All', lockerStatus: 'All', bookingStatus: 'All', paymentStatus: 'All', complaintStatus: 'All' },
    selectedRating: 0, otpDemo: null
  };
  let chartInstances = {};

  function saveDB() {
    try { localStorage.setItem(DB_KEY, JSON.stringify(db)); }
    catch (e) { toast('Storage is full or unavailable.', true); }
  }
  function saveSession() {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch (e) { /* ignore */ }
  }
  function loadSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); }
    catch (e) { return null; }
  }
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* ignore */ }
    const icon = theme === 'dark' ? '☀' : '☾';
    $('themeBtn').textContent = icon;
  }
  function currentStudent() {
    return session && session.role === 'student'
      ? db.students.find((s) => s.id === session.id) || null : null;
  }
  const isAdmin = () => !!(session && session.role === 'admin');
  const getZone = (id) => db.zones.find((z) => z.id === id);
  const getLocker = (id) => db.lockers.find((l) => l.id === id);
  const getBooking = (id) => db.bookings.find((b) => b.id === id);
  const studentName = (id) => {
    const s = db.students.find((x) => x.id === id);
    return s ? s.name : 'Student';
  };
  const rateFor = (locker) => locker.rate || db.settings.prices[locker.size] || 10;

  function notify(target, text, type) {
    db.notifications.unshift({ id: uid('NT'), target, text, type: type || 'info', read: false, createdAt: nowIso() });
  }
  function paymentRecords(status) {
    return db.payments.filter((p) => p.status === status);
  }
  function totalPaid() {
    return db.payments.filter((p) => p.status === 'Success').reduce((s, p) => s + Number(p.amount || 0), 0)
         - db.payments.filter((p) => p.status === 'Refunded').reduce((s, p) => s + Number(p.amount || 0), 0);
  }
  function lockerStatusCounts() {
    const c = { Available: 0, Occupied: 0, Reserved: 0, Maintenance: 0 };
    db.lockers.forEach((l) => { if (c[l.status] != null) c[l.status]++; });
    return c;
  }

  /* Demo data for college presentation: 10 students, 5 zones, 50 lockers,
     bookings in all 4 states, payments, complaints, feedback and access log. */
  async function seedDB() {
    const prices = { Small: 10, Medium: 20, Large: 30 };
    const rawStudents = [
      ['ST101', 'Aarav Sharma', 'CS101', 'CSE', 'aarav@college.edu', '9876543210'],
      ['ST102', 'Priya Nair', 'CS102', 'CSE', 'priya@college.edu', '9876543211'],
      ['ST103', 'Rohan Verma', 'ME201', 'Mechanical', 'rohan@college.edu', '9876543212'],
      ['ST104', 'Sneha Patel', 'EC301', 'ECE', 'sneha@college.edu', '9876543213'],
      ['ST105', 'Kabir Singh', 'CE401', 'Civil', 'kabir@college.edu', '9876543214'],
      ['ST106', 'Ananya Iyer', 'IT501', 'IT', 'ananya@college.edu', '9876543215'],
      ['ST107', 'Dev Mehta', 'CS103', 'CSE', 'dev@college.edu', '9876543216'],
      ['ST108', 'Meera Joshi', 'ME202', 'Mechanical', 'meera@college.edu', '9876543217'],
      ['ST109', 'Arjun Rao', 'EC302', 'ECE', 'arjun@college.edu', '9876543218'],
      ['ST110', 'Kavya Nair', 'CE402', 'Civil', 'kavya@college.edu', '9876543219']
    ];
    const students = [];
    for (const [id, name, rollNo, department, email, mobile] of rawStudents) {
      students.push({ id, name, rollNo, department, email, mobile, salt: rollNo,
        passwordHash: await hashPassword('1234', rollNo), blocked: false, photo: null });
    }
    const adminSalt = 'ADMIN';
    const admin = { id: 'ADMIN1', username: 'admin', salt: adminSalt,
      passwordHash: await hashPassword('admin123', adminSalt) };

    const zones = [
      { id: 'Z1', name: 'Library', icon: 'book', tag: 'Quiet study & bag storage' },
      { id: 'Z2', name: 'Academic Block', icon: 'building', tag: 'Between-lecture parcel pickup' },
      { id: 'Z3', name: 'Sports Complex', icon: 'sport', tag: 'Kit & sports gear lockers' },
      { id: 'Z4', name: 'Canteen', icon: 'cup', tag: 'Quick lunch-box lockers' },
      { id: 'Z5', name: 'Hostel', icon: 'bed', tag: 'Overnight storage' }
    ];
    const lockers = [];
    let num = 1;
    zones.forEach((z, zi) => {
      SIZE_PATTERN.forEach((size, si) => {
        lockers.push({ id: 'L' + num, number: String(num), zoneId: z.id, zoneName: z.name,
          size, rate: prices[size], status: 'Available' });
        num++;
      });
    });
    const lockerByNum = (n) => lockers.find((l) => l.number === String(n));

    const now = Date.now();
    const hrs = (h) => new Date(now + h * 3600000).toISOString();
    const bookings = [];
    const payments = [];
    const accessLog = [];
    let pSeq = 1;
    const addPayment = (booking, amount, status, method) => {
      const p = { id: 'TXN-' + (10000 + pSeq++), bookingId: booking.id, studentId: booking.studentId,
        amount, method: method || 'UPI', status, createdAt: booking.createdAt };
      payments.push(p);
      booking.paymentId = p.id;
      booking.paymentStatus = status;
    };
    const makeBooking = (o) => {
      const l = lockerByNum(o.lockerNumber);
      const b = {
        id: 'LB-' + (1001 + bookings.length), studentId: o.studentId, lockerId: l.id,
        lockerNumber: l.number, zoneName: l.zoneName, size: l.size, rate: l.rate,
        type: o.type || 'Instant', status: o.status,
        startAt: o.startAt, endAt: o.endAt, durationHours: o.durationHours || 2,
        totalFee: o.totalFee || 0, accessPin: o.pin || genPin(),
        isOpen: false, wrongAttempts: 0, pinBlockedUntil: null,
        paymentStatus: 'Pending', paymentId: null,
        createdAt: o.createdAt || o.startAt, endedAt: o.endedAt || null,
        refundAmount: 0, warnedSoon: false, warnedExpired: false, feedbackGiven: false
      };
      bookings.push(b);
      l.status = o.status === 'Active' ? 'Occupied' : o.status === 'Upcoming' ? 'Reserved' : l.status;
      if (o.status !== 'Cancelled') addPayment(b, b.totalFee, o.paymentStatus || 'Success', o.method || 'UPI');
      return b;
    };

    // Active bookings (8)
    const activeSeed = [
      { lockerNumber: 1, studentId: 'ST101', ago: 0.6, hours: 3, pin: '4826' },
      { lockerNumber: 4, studentId: 'ST102', ago: 1.2, hours: 4, pin: '1937' },
      { lockerNumber: 12, studentId: 'ST103', ago: 2.5, hours: 5, pin: '6042' },
      { lockerNumber: 17, studentId: 'ST104', ago: 0.9, hours: 3, pin: '8251' },
      { lockerNumber: 23, studentId: 'ST105', ago: 1.7, hours: 4, pin: '3179' },
      { lockerNumber: 28, studentId: 'ST106', ago: 0.4, hours: 2, pin: '9408' },
      { lockerNumber: 35, studentId: 'ST107', ago: 2.1, hours: 5, pin: '5620' },
      { lockerNumber: 42, studentId: 'ST108', ago: 1.1, hours: 4, pin: '2743' }
    ];
    activeSeed.forEach((s) => {
      const start = new Date(now - s.ago * 3600000).toISOString();
      const end = new Date(new Date(start).getTime() + s.hours * 3600000).toISOString();
      const l = lockerByNum(s.lockerNumber);
      makeBooking({ lockerNumber: s.lockerNumber, studentId: s.studentId, status: 'Active',
        startAt: start, endAt: end, durationHours: s.hours, totalFee: l.rate * s.hours, pin: s.pin });
    });
    // Upcoming reservations (4)
    [['#6', 'ST109', 6, 5], ['#14', 'ST110', 14, 20], ['#31', 'ST101', 31, 26], ['#47', 'ST104', 47, 8]].forEach(([_, sid, n, ahead]) => {
      const l = lockerByNum(n);
      const start = hrs(ahead), end = hrs(ahead + 2);
      makeBooking({ lockerNumber: n, studentId: sid, status: 'Upcoming', type: 'Reservation',
        startAt: start, endAt: end, durationHours: 2, totalFee: l.rate * 2, createdAt: hrs(-1) });
    });
    // Completed bookings (5)
    [[2, 'ST101', 30], [9, 'ST102', 50], [19, 'ST103', 26], [26, 'ST105', 72], [39, 'ST107', 48]].forEach(([n, sid, ago]) => {
      const l = lockerByNum(n), hours = 2;
      const start = new Date(now - ago * 3600000).toISOString();
      const end = new Date(now - (ago - hours) * 3600000).toISOString();
      makeBooking({ lockerNumber: n, studentId: sid, status: 'Completed',
        startAt: start, endAt: end, endedAt: end, durationHours: hours,
        totalFee: l.rate * hours, createdAt: start });
    });
    // Cancelled bookings (2)
    [[8, 'ST106', 'Refunded'], [33, 'ST108', 'Failed']].forEach(([n, sid, payStatus]) => {
      const l = lockerByNum(n);
      const b = makeBooking({ lockerNumber: n, studentId: sid, status: 'Cancelled',
        startAt: hrs(-30), endAt: hrs(-28), durationHours: 2, totalFee: 0, createdAt: hrs(-31) });
      b.paymentStatus = payStatus;
      if (payStatus === 'Refunded') {
        payments.push({ id: 'TXN-' + (10000 + pSeq++), bookingId: b.id, studentId: sid,
          amount: l.rate * 2, method: 'UPI', status: 'Refunded', createdAt: hrs(-30) });
      }
    });
    // One pending (cash at counter) and one failed demo transaction
    payments.push({ id: 'TXN-' + (10000 + pSeq++), bookingId: bookings[1].id, studentId: 'ST102',
      amount: bookings[1].totalFee, method: 'Cash at Counter', status: 'Pending', createdAt: hrs(-1.2) });
    payments.push({ id: 'TXN-' + (10000 + pSeq++), bookingId: bookings[4].id, studentId: 'ST105',
      amount: bookings[4].totalFee, method: 'Debit Card', status: 'Failed', createdAt: hrs(-1.7) });

    // Maintenance lockers (5)
    [10, 21, 30, 44, 50].forEach((n) => { lockerByNum(n).status = 'Maintenance'; });

    const complaints = [
      { id: 'CMP-201', studentId: 'ST101', lockerNumber: '1', type: 'Locker not opening', description: 'PIN worked yesterday but the door feels jammed today.', status: 'Pending', reply: '', createdAt: hrs(-2) },
      { id: 'CMP-202', studentId: 'ST103', lockerNumber: '12', type: 'Damaged locker', description: 'The handle is loose on locker 12.', status: 'In Progress', reply: 'Maintenance team notified.', createdAt: hrs(-8) },
      { id: 'CMP-203', studentId: 'ST104', lockerNumber: '17', type: 'Payment issue', description: 'Payment succeeded but status showed pending for a minute.', status: 'Resolved', reply: 'Verified and updated. Amount credited automatically.', createdAt: hrs(-26) },
      { id: 'CMP-204', studentId: 'ST106', lockerNumber: '28', type: 'Booking issue', description: 'Need to extend my reservation by one hour.', status: 'Resolved', reply: 'Extension is available from My Bookings.', createdAt: hrs(-40) }
    ];
    const feedback = [
      { id: 'FB-301', studentId: 'ST101', bookingId: bookings[9].id, lockerNumber: '2', rating: 5, comment: 'Very clean locker and smooth unlock.', createdAt: hrs(-28) },
      { id: 'FB-302', studentId: 'ST102', bookingId: bookings[10].id, lockerNumber: '9', rating: 4, comment: 'Convenient location near the library.', createdAt: hrs(-48) },
      { id: 'FB-303', studentId: 'ST103', bookingId: bookings[11].id, lockerNumber: '19', rating: 3, comment: 'QR code helped, but signage could be clearer.', createdAt: hrs(-24) }
    ];
    accessLog.push(
      { id: 'AL-1', bookingId: bookings[0].id, studentId: 'ST101', lockerNumber: '1', action: 'Unlock', createdAt: hrs(-0.5) },
      { id: 'AL-2', bookingId: bookings[0].id, studentId: 'ST101', lockerNumber: '1', action: 'Lock', createdAt: hrs(-0.45) },
      { id: 'AL-3', bookingId: bookings[1].id, studentId: 'ST102', lockerNumber: '4', action: 'Unlock', createdAt: hrs(-1) },
      { id: 'AL-4', bookingId: bookings[2].id, studentId: 'ST103', lockerNumber: '12', action: 'Wrong PIN', createdAt: hrs(-2) },
      { id: 'AL-5', bookingId: bookings[2].id, studentId: 'ST103', lockerNumber: '12', action: 'Unlock', createdAt: hrs(-1.95) }
    );
    const notifications = [
      { id: 'NT-1', target: 'student:ST101', text: 'Booking confirmed for Locker #1 in Library.', type: 'booking', read: false, createdAt: hrs(-0.6) },
      { id: 'NT-2', target: 'student:ST101', text: 'Upcoming reservation: Locker #31 starts soon.', type: 'booking', read: false, createdAt: hrs(-2) },
      { id: 'NT-3', target: 'admin', text: 'New complaint CMP-201 needs attention.', type: 'complaint', read: false, createdAt: hrs(-2) },
      { id: 'NT-4', target: 'admin', text: '5 lockers are currently under maintenance.', type: 'maintenance', read: false, createdAt: hrs(-6) }
    ];

    db = {
      version: 2, students, admin, zones, lockers, bookings, payments,
      complaints, feedback, notifications, accessLog,
      settings: { prices, maxDuration: 24, maxBookings: 2, notifications: true, theme: 'light' }
    };
    saveDB();
    return db;
  }

  function loadDB() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && p.version === 2 && Array.isArray(p.lockers) && Array.isArray(p.bookings)) return p;
      }
    } catch (e) { /* reseed on corrupt data */ }
    return null;
  }

  /* -------------------- 3. SHARED UI HELPERS -------------------- */
  function shell() {
    return { backdrop: $('modalBackdrop'), sheet: $('modalSheet'), toast: $('toast'), loading: $('loadingOverlay'), loadText: $('loadingText') };
  }
  let toastTimer = null;
  function toast(msg, isError) {
    const el = shell().toast;
    el.textContent = msg;
    el.classList.toggle('error', !!isError);
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3400);
  }
  function openModal(html) {
    const s = shell();
    s.sheet.innerHTML = '<div class="sheet-handle"></div>' + html;
    s.backdrop.classList.remove('hidden');
  }
  function closeModal() {
    const s = shell();
    s.backdrop.classList.add('hidden');
    s.sheet.innerHTML = '';
  }
  function modalOpen() {
    return !$('modalBackdrop').classList.contains('hidden');
  }
  function showLoading(text, done) {
    const s = shell();
    s.loadText.textContent = text || 'Processing...';
    s.loading.classList.remove('hidden');
    setTimeout(() => {
      s.loading.classList.add('hidden');
      if (typeof done === 'function') done();
    }, 950);
  }
  function confirmPopup(title, message, onYes, yesLabel) {
    openModal(
      '<button type="button" class="modal-close" data-act="close-modal" aria-label="Close">×</button>' +
      '<div class="eyebrow">PLEASE CONFIRM</div>' +
      '<h3 class="sheet-title">' + esc(title) + '</h3>' +
      '<p class="sheet-sub">' + esc(message) + '</p>' +
      '<div class="sheet-actions"><button type="button" class="btn btn-outline" data-act="close-modal">Cancel</button>' +
      '<button type="button" class="btn btn-danger" id="confirmYesBtn">' + esc(yesLabel || 'Confirm') + '</button></div>'
    );
    $('confirmYesBtn').addEventListener('click', () => { closeModal(); onYes(); });
  }
  function toggleTheme() {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    if (db) { db.settings.theme = next; saveDB(); }
    if (isAdmin()) renderAdminScreen(); else renderStudentScreen();
  }
  function updateBellBadges() {
    const target = isAdmin() ? 'admin' : 'student:' + (currentStudent() ? currentStudent().id : '');
    const unread = db.notifications.filter((n) => n.target === target && !n.read).length;
    const badge = $('bellBadge');
    badge.textContent = String(unread);
    badge.classList.toggle('hidden', unread === 0);
    const sideBadge = $('sideComplaintBadge');
    if (sideBadge) {
      const open = db.complaints.filter((c) => c.status !== 'Resolved').length;
      sideBadge.textContent = String(open);
      sideBadge.classList.toggle('hidden', open === 0);
    }
  }
  function openNotifications() {
    const target = isAdmin() ? 'admin' : 'student:' + (currentStudent() ? currentStudent().id : '');
    const list = db.notifications.filter((n) => n.target === target).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    openModal(
      '<button type="button" class="modal-close" data-act="close-modal" aria-label="Close">×</button>' +
      '<div class="eyebrow">ALERTS</div><h3 class="sheet-title">Notifications</h3>' +
      '<div class="btn-row" style="margin:0 0 12px"><button type="button" class="btn btn-subtle btn-sm" data-act="mark-all-read">Mark All as Read</button></div>' +
      (list.length ? list.slice(0, 25).map((n) =>
        '<div class="notif-item' + (n.read ? '' : ' unread') + '"><b>' + esc(n.text) + '</b><small>' + esc(fmtTime(n.createdAt)) + '</small></div>').join('')
        : '<div class="empty-state"><strong>No notifications</strong>You are all caught up.</div>')
    );
  }
  function markAllRead() {
    const target = isAdmin() ? 'admin' : 'student:' + (currentStudent() ? currentStudent().id : '');
    db.notifications.forEach((n) => { if (n.target === target) n.read = true; });
    saveDB(); updateBellBadges(); openNotifications();
    if (!isAdmin() && ui.studentScreen === 'home') renderHome();
  }

  /* Simulated QR code pattern for demo passes (deterministic from booking ID).
     Finder squares make it look like a QR; it is not a real payment/scannable code. */
  function demoQR(text) {
    let seed = 7;
    for (let i = 0; i < text.length; i++) seed = (seed * 31 + text.charCodeAt(i)) >>> 0;
    const N = 21;
    const grid = Array.from({ length: N }, () => Array(N).fill(0));
    const finder = (r0, c0) => {
      for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
        const edge = r === 0 || r === 6 || c === 0 || c === 6;
        const core = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        grid[r0 + r][c0 + c] = edge || core ? 1 : 0;
      }
    };
    finder(0, 0); finder(0, N - 7); finder(N - 7, 0);
    for (let i = 8; i < N - 8; i++) { grid[6][i] = i % 2; grid[i][6] = i % 2; }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      const inFinder = (r < 8 && c < 8) || (r < 8 && c >= N - 8) || (r >= N - 8 && c < 8) || r === 6 || c === 6;
      if (!inFinder) { seed = (seed * 1103515245 + 12345) >>> 0; grid[r][c] = (seed >>> 16) % 2; }
    }
    let cells = '';
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      cells += '<i style="background:' + (grid[r][c] ? '#10141c' : '#fff') + '"></i>';
    }
    return '<div class="qr-box"><div class="qr-grid" style="grid-template-columns:repeat(' + N + ',1fr);grid-template-rows:repeat(' + N + ',1fr)">' + cells + '</div></div>';
  }
  function showQRModal(booking) {
    openModal(
      '<button type="button" class="modal-close" data-act="close-modal" aria-label="Close">×</button>' +
      '<div class="eyebrow">DIGITAL ACCESS PASS</div><h3 class="sheet-title">Locker #' + esc(booking.lockerNumber) + '</h3>' +
      '<p class="sheet-sub">Booking ' + esc(booking.id) + ' · ' + esc(booking.zoneName) + ' · Show this pass at the locker.</p>' +
      '<div style="text-align:center">' + demoQR(booking.id + '|' + booking.lockerNumber + '|' + booking.accessPin) +
      '<div class="pin-display" style="margin-top:12px"><small>Access PIN</small><div class="pin-digits">' + esc(booking.accessPin) + '</div></div></div>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="close-modal">Done</button>'
    );
  }
  function downloadCSV(filename, rows) {
    const csv = rows.map((r) => r.map((cell) => '"' + String(cell == null ? '' : cell).replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast(filename + ' downloaded');
  }
  function downloadReceipt(p) {
    if (!p || !p.id) { toast('No receipt available for this record.', true); return; }
    const b = getBooking(p.bookingId);
    const lines = [
      'LOCKERBOX — SMART CAMPUS DIGITAL LOCKER',
      'Simulated Payment Receipt (Demo Only)', '',
      'Transaction ID : ' + p.id,
      'Booking ID     : ' + p.bookingId,
      'Student        : ' + studentName(p.studentId),
      'Locker         : #' + (b ? b.lockerNumber : '—') + ' (' + (b ? b.zoneName : '—') + ')',
      'Payment Method : ' + p.method,
      'Status         : ' + p.status,
      'Amount         : ' + rupee(p.amount),
      'Date           : ' + fmtTime(p.createdAt), '',
      'This is a computer-generated demo receipt.'
    ];
    if (window.jspdf && window.jspdf.jsPDF) {
      const doc = new window.jspdf.jsPDF();
      doc.setFontSize(16); doc.text('LockerBox Payment Receipt', 18, 22);
      doc.setFontSize(11);
      lines.slice(2).forEach((line, i) => doc.text(line, 18, 38 + i * 8));
      doc.save(p.id + '.pdf');
      toast('PDF receipt downloaded');
    } else {
      // Offline fallback: open a print-friendly receipt (Save as PDF from browser)
      const w = window.open('', '_blank');
      if (w) {
        w.document.write('<pre style="font:14px monospace;padding:28px">' + esc(lines.join('\n')) + '</pre><script>window.print();</script>');
        w.document.close();
        toast('Print dialog opened — choose Save as PDF');
      } else toast('Allow pop-ups to download the receipt', true);
    }
  }
  function liveTimerText(b) {
    if (b.status === 'Active') {
      return { elapsed: fmtClock(Date.now() - new Date(b.startAt).getTime()),
               remaining: fmtClock(new Date(b.endAt).getTime() - Date.now()),
               amount: rupee(hoursUsed(b.startAt) * b.rate) };
    }
    return { elapsed: '—', remaining: '—', amount: rupee(b.totalFee) };
  }
  function updateLiveTimers() {
    document.querySelectorAll('[data-live][data-booking]').forEach((el) => {
      const b = getBooking(el.dataset.booking);
      if (b) el.textContent = liveTimerText(b)[el.dataset.live];
    });
  }
  function processScheduled() {
    if (!db) return;
    const now = Date.now();
    let changed = false;
    db.bookings.forEach((b) => {
      if (b.status === 'Upcoming' && now >= new Date(b.startAt).getTime()) {
        b.status = 'Active';
        const l = getLocker(b.lockerId); if (l) l.status = 'Occupied';
        notify('student:' + b.studentId, 'Your reservation for Locker #' + b.lockerNumber + ' is now active.', 'booking');
        changed = true;
      }
      if (b.status === 'Active' && db.settings.notifications) {
        const left = new Date(b.endAt).getTime() - now;
        if (!b.warnedSoon && left > 0 && left <= 30 * 60000) {
          b.warnedSoon = true;
          notify('student:' + b.studentId, 'Rental ending soon: Locker #' + b.lockerNumber + ' expires in 30 minutes.', 'expiry');
          changed = true;
        }
        if (!b.warnedExpired && left <= 0) {
          b.warnedExpired = true;
          notify('student:' + b.studentId, 'Rental expired: Locker #' + b.lockerNumber + '. Please End Rental.', 'expiry');
          notify('admin', 'Overdue booking ' + b.id + ' (Locker #' + b.lockerNumber + ').', 'expiry');
          changed = true;
        }
      }
    });
    if (changed) { saveDB(); updateBellBadges(); }
  }

  /* -------------------- 4. AUTH & SCREEN ROUTING -------------------- */
  function closeDrawer() {
    $('adminDrawer').classList.remove('open');
    $('drawerBackdrop').classList.add('hidden');
  }
  function showShell() {
    const admin = isAdmin();
    $('menuToggleBtn').classList.toggle('hidden', !admin);
    $('brandSub').textContent = admin ? 'Admin Console'
      : currentStudent() ? (currentStudent().name + ' · ' + currentStudent().rollNo) : 'Smart Campus Digital Locker';
    if (!admin) closeDrawer();
    updateBellBadges();
  }
  function setStudentScreen(name) {
    if (name !== 'auth' && !currentStudent()) name = 'auth';
    ui.studentScreen = name;
    $('screen-admin').classList.add('hidden');
    ['auth', 'home', 'zones', 'wall', 'bookings', 'payments', 'profile'].forEach((s) => {
      $('screen-' + s).classList.toggle('hidden', s !== name);
    });
    $('bottomNav').classList.toggle('hidden', name === 'auth');
    const idx = { home: 0, zones: 1, wall: 1, bookings: 2, payments: 3, profile: 4 }[name] || 0;
    $('bottomNav').style.setProperty('--nav-index', String(idx));
    document.querySelectorAll('#bottomNav .nav-item').forEach((b, i) => {
      b.classList.toggle('active', i === idx);
      if (i === idx) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    });
    renderStudentScreen();
    $('appBody').scrollTop = 0;
  }
  function setAdminScreen(name) {
    if (!isAdmin()) return;
    ui.adminScreen = name;
    ['auth', 'home', 'zones', 'wall', 'bookings', 'payments', 'profile'].forEach((s) => $('screen-' + s).classList.add('hidden'));
    $('screen-admin').classList.remove('hidden');
    ['dashboard', 'students', 'lockers', 'zones', 'bookings', 'payments', 'complaints', 'reports', 'settings'].forEach((s) => {
      $('admin-' + s).classList.toggle('hidden', s !== name);
    });
    document.querySelectorAll('#adminSideNav .side-link[data-admin]').forEach((b) => b.classList.toggle('active', b.dataset.admin === name));
    $('bottomNav').classList.add('hidden');
    closeDrawer();
    renderAdminScreen();
    $('appBody').scrollTop = 0;
  }
  function renderStudentScreen() {
    const s = ui.studentScreen;
    if (s === 'auth') renderAuth();
    else if (s === 'home') renderHome();
    else if (s === 'zones') renderZones();
    else if (s === 'wall') renderWall();
    else if (s === 'bookings') renderBookings();
    else if (s === 'payments') renderPayments();
    else if (s === 'profile') renderProfile();
  }
  function renderAdminScreen() {
    const s = ui.adminScreen;
    if (s === 'dashboard') renderAdminDashboard();
    else if (s === 'students') renderAdminStudents();
    else if (s === 'lockers') renderAdminLockers();
    else if (s === 'zones') renderAdminZones();
    else if (s === 'bookings') renderAdminBookings();
    else if (s === 'payments') renderAdminPayments();
    else if (s === 'complaints') renderAdminComplaints();
    else if (s === 'reports') renderAdminReports();
    else if (s === 'settings') renderAdminSettings();
  }
  function renderAuth() {
    const c = lockerStatusCounts();
    $('heroZones').textContent = String(db.zones.length);
    $('heroAvailable').textContent = String(c.Available);
    $('heroTotal').textContent = String(db.lockers.length);
    const adminRole = ui.authRole === 'admin';
    document.querySelectorAll('#authRoleTabs .seg-btn').forEach((b) => b.classList.toggle('active', (b.dataset.role === 'admin') === adminRole));
    $('authModeTabs').classList.toggle('hidden', adminRole);
    document.querySelectorAll('#authModeTabs .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === ui.authMode));
    $('authLoginBox').classList.toggle('hidden', !adminRole && ui.authMode !== 'login');
    $('authRegisterBox').classList.toggle('hidden', adminRole || ui.authMode !== 'register');
    $('authForgotBox').classList.toggle('hidden', adminRole || ui.authMode !== 'forgot');
    $('loginIdLabel').textContent = adminRole ? 'Username' : 'Roll Number';
    $('loginRoll').placeholder = adminRole ? 'admin' : 'e.g. CS101';
    $('quickDemoBtn').textContent = adminRole ? 'Quick Demo Login (Admin)' : 'Quick Demo Login (CS101)';
    $('authHint').innerHTML = adminRole
      ? 'Demo admin: <strong>admin</strong> / <strong>admin123</strong>'
      : 'Demo student: <strong>CS101</strong> / <strong>1234</strong>';
    ['loginMsg', 'registerMsg', 'forgotMsg'].forEach((id) => { $(id).textContent = ''; });
  }
  async function doLogin() {
    const msg = $('loginMsg');
    msg.textContent = '';
    const val = $('loginRoll').value.trim();
    const pw = $('loginPass').value;
    if (!val || !pw) { msg.textContent = 'Enter both fields.'; return; }
    if (ui.authRole === 'admin') {
      if (val.toLowerCase() !== db.admin.username.toLowerCase() || !(await verifyPassword(pw, db.admin.salt, db.admin.passwordHash))) {
        msg.textContent = 'Invalid admin username or password.'; return;
      }
      session = { role: 'admin', id: db.admin.id };
      saveSession(); showShell(); setAdminScreen('dashboard');
      toast('Admin signed in');
    } else {
      const s = db.students.find((x) => x.rollNo.toLowerCase() === val.toLowerCase());
      if (!s || !(await verifyPassword(pw, s.salt, s.passwordHash))) { msg.textContent = 'Invalid Roll Number or Password.'; return; }
      if (s.blocked) { msg.textContent = 'This account is blocked by the admin. Please contact the help desk.'; return; }
      session = { role: 'student', id: s.id };
      saveSession(); showShell(); setStudentScreen('home');
      toast('Welcome back, ' + s.name.split(' ')[0] + '!');
    }
    $('loginPass').value = '';
  }
  function quickDemoLogin() {
    $('loginRoll').value = ui.authRole === 'admin' ? 'admin' : 'CS101';
    $('loginPass').value = ui.authRole === 'admin' ? 'admin123' : '1234';
    doLogin();
  }
  async function doRegister() {
    const msg = $('registerMsg');
    msg.textContent = '';
    const name = $('regName').value.trim(), rollNo = $('regRoll').value.trim().toUpperCase();
    const department = $('regDept').value, email = $('regEmail').value.trim().toLowerCase();
    const mobile = $('regPhone').value.trim(), pw = $('regPass').value, confirm = $('regConfirm').value;
    if (!name || !rollNo || !email || !mobile || !pw) { msg.textContent = 'Please fill in all fields.'; return; }
    if (!/^[A-Z0-9-]{3,15}$/.test(rollNo)) { msg.textContent = 'Roll Number should be 3–15 letters/digits.'; return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { msg.textContent = 'Enter a valid email address.'; return; }
    if (!/^\d{10}$/.test(mobile)) { msg.textContent = 'Mobile number must be exactly 10 digits.'; return; }
    if (pw.length < 4) { msg.textContent = 'Password must be at least 4 characters.'; return; }
    if (pw !== confirm) { msg.textContent = 'Passwords do not match.'; return; }
    if (db.students.some((s) => s.rollNo.toUpperCase() === rollNo)) { msg.textContent = 'This Roll Number is already registered.'; return; }
    if (db.students.some((s) => s.email.toLowerCase() === email)) { msg.textContent = 'This Email is already registered.'; return; }
    const id = uid('ST');
    const student = { id, name, rollNo, department, email, mobile, salt: rollNo,
      passwordHash: await hashPassword(pw, rollNo), blocked: false, photo: null };
    db.students.push(student);
    notify('admin', 'New student registered: ' + name + ' (' + rollNo + ').', 'student');
    saveDB();
    ['regName', 'regRoll', 'regEmail', 'regPhone', 'regPass', 'regConfirm'].forEach((k) => { $(k).value = ''; });
    session = { role: 'student', id }; saveSession(); showShell(); setStudentScreen('home');
    toast('Account created. Welcome, ' + name.split(' ')[0] + '!');
  }
  function sendForgotOtp() {
    const roll = $('forgotRoll').value.trim().toUpperCase();
    const s = db.students.find((x) => x.rollNo.toUpperCase() === roll);
    if (!s) { $('forgotMsg').textContent = 'No student found with that Roll Number.'; return; }
    ui.otpDemo = { rollNo: roll, otp: genOtp() };
    $('forgotOtpBox').classList.remove('hidden');
    $('forgotMsg').textContent = '';
    const holder = $('demoOtpBanner') || document.createElement('div');
    holder.id = 'demoOtpBanner'; holder.className = 'otp-banner';
    holder.textContent = 'Demo OTP for ' + roll + ': ' + ui.otpDemo.otp + ' (no real SMS sent)';
    $('forgotOtpBox').prepend(holder);
    toast('Simulated OTP generated');
  }
  async function resetWithOtp() {
    const otp = $('forgotOtp').value.trim(), pw = $('forgotNewPass').value;
    if (!ui.otpDemo) { $('forgotMsg').textContent = 'Request an OTP first.'; return; }
    if (otp !== ui.otpDemo.otp) { $('forgotMsg').textContent = 'Incorrect OTP. Please check the demo OTP above.'; return; }
    if (pw.length < 4) { $('forgotMsg').textContent = 'New password must be at least 4 characters.'; return; }
    const s = db.students.find((x) => x.rollNo.toUpperCase() === ui.otpDemo.rollNo);
    if (!s) return;
    s.passwordHash = await hashPassword(pw, s.salt);
    ui.otpDemo = null;
    $('forgotOtp').value = ''; $('forgotNewPass').value = '';
    const banner = $('demoOtpBanner'); if (banner) banner.remove();
    $('forgotOtpBox').classList.add('hidden');
    ui.authMode = 'login'; renderAuth();
    toast('Password reset successfully. Please sign in.');
  }
  function logoutConfirm() {
    confirmPopup('Log Out?', 'You will be signed out of LockerBox. Your data stays saved in this browser.', () => {
      session = null; saveSession(); ui.otpDemo = null;
      $('loginRoll').value = ''; $('loginPass').value = '';
      ui.authRole = 'student'; ui.authMode = 'login';
      showShell(); setStudentScreen('auth');
      toast('Logged out');
    }, 'Log Out');
  }

  /* -------------------- 5. STUDENT SCREENS -------------------- */
  function myBookings() {
    const sid = currentStudent() ? currentStudent().id : '';
    return db.bookings.filter((b) => b.studentId === sid).sort((a, b) => new Date(b.startAt) - new Date(a.startAt));
  }
  function initials(name) {
    return String(name || 'ST').trim().split(/\s+/).slice(0, 2).map((p) => p[0] || '').join('').toUpperCase();
  }
  function avatarHTML(s, cls) {
    return s.photo ? '<div class="' + cls + '"><img src="' + esc(s.photo) + '" alt="Profile" /></div>'
                   : '<div class="' + cls + '">' + esc(initials(s.name)) + '</div>';
  }
  function compactBooking(b) {
    return '<div class="rental-card" style="padding:12px">' +
      '<div class="rental-top"><div class="rental-door">' + esc(b.lockerNumber) + '</div>' +
      '<div><div class="rental-title">Locker #' + esc(b.lockerNumber) + ' · ' + esc(b.zoneName) + '</div>' +
      '<div class="rental-sub">' + esc(b.id) + ' · ' + esc(fmtTime(b.startAt)) + '</div></div>' +
      '<span class="status-tag ' + esc(b.status.toLowerCase()) + '">' + esc(b.status) + '</span></div>' +
      (b.status === 'Upcoming' ? '<div class="btn-row"><button type="button" class="btn btn-primary btn-xs" data-act="pay-now" data-id="' + esc(b.id) + '">Pay Now</button>' +
        '<button type="button" class="btn btn-subtle btn-xs" data-act="cancel-booking" data-id="' + esc(b.id) + '">Cancel</button></div>' : '') +
    '</div>';
  }
  function renderHome() {
    const s = currentStudent();
    if (!s) return setStudentScreen('auth');
    const c = lockerStatusCounts();
    const mine = myBookings();
    const active = mine.filter((b) => b.status === 'Active');
    const upcoming = mine.filter((b) => b.status === 'Upcoming');
    const paid = db.payments.filter((p) => p.studentId === s.id && p.status === 'Success')
      .reduce((n, p) => n + Number(p.amount || 0), 0)
      - db.payments.filter((p) => p.studentId === s.id && p.status === 'Refunded')
      .reduce((n, p) => n + Number(p.amount || 0), 0);
    const hour = new Date().getHours();
    const greet = hour < 12 ? 'Good Morning' : hour < 17 ? 'Good Afternoon' : 'Good Evening';
    $('homeGreeting').textContent = greet.toUpperCase() + ', ' + s.rollNo;
    $('homeTitle').textContent = 'Welcome, ' + s.name.split(' ')[0] + '!';
    $('homeSubtitle').textContent = 'Manage your campus lockers, rentals and payments in one place.';
    $('homeProfile').innerHTML = avatarHTML(s, 'avatar') +
      '<div><div class="strip-name">' + esc(s.name) + '</div><div class="strip-sub">' + esc(s.rollNo) + ' · ' + esc(s.department) + '</div></div>' +
      '<span class="strip-badge">Student</span>';
    $('homeStats').innerHTML =
      '<div class="stat-box"><strong>' + db.lockers.length + '</strong><span>Total Lockers</span></div>' +
      '<div class="stat-box good"><strong>' + c.Available + '</strong><span>Available</span></div>' +
      '<div class="stat-box accent"><strong>' + active.length + '</strong><span>My Active</span></div>' +
      '<div class="stat-box warn"><strong>' + upcoming.length + '</strong><span>Upcoming</span></div>' +
      '<div class="stat-box"><strong>' + rupee(paid) + '</strong><span>Total Paid</span></div>';
    $('homeUpcoming').innerHTML = upcoming.length ? upcoming.slice(0, 2).map(compactBooking).join('')
      : '<div class="card empty-state"><strong>No upcoming reservations</strong>Use Book Locker to reserve one for later.</div>';
    $('homeRecent').innerHTML = mine.length ? mine.slice(0, 3).map(compactBooking).join('')
      : '<div class="card empty-state"><strong>No bookings yet</strong>Start with the Book Locker button above.</div>';
    const notes = db.notifications.filter((n) => n.target === 'student:' + s.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    $('homeNotifications').innerHTML = notes.length ? notes.slice(0, 3).map((n) =>
      '<div class="notif-item' + (n.read ? '' : ' unread') + '"><b>' + esc(n.text) + '</b><small>' + esc(fmtTime(n.createdAt)) + '</small></div>').join('')
      : '<div class="card empty-state"><strong>No notifications</strong>Updates about your bookings appear here.</div>';
  }
  function searchLockerResults(q) {
    const list = db.lockers.filter((l) => l.number.includes(q)).slice(0, 12);
    if (!list.length) return '<div class="card empty-state"><strong>No locker found</strong>Try another locker number.</div>';
    return list.map((l) => '<div class="rental-card" style="padding:12px"><div class="rental-top">' +
      '<div class="rental-door">' + esc(l.number) + '</div><div><div class="rental-title">Locker #' + esc(l.number) + ' · ' + esc(l.zoneName) + '</div>' +
      '<div class="rental-sub">' + esc(l.size) + ' · ' + rupee(l.rate) + '/hr</div></div>' +
      '<span class="chip-small ' + esc(l.status.toLowerCase()) + '">' + esc(l.status) + '</span></div>' +
      '<div class="btn-row"><button type="button" class="btn btn-outline btn-xs" data-act="open-wall" data-id="' + esc(l.zoneId) + '">View Wall</button>' +
      (l.status === 'Available' ? '<button type="button" class="btn btn-primary btn-xs" data-act="book-locker" data-id="' + esc(l.id) + '">Book Now</button>' : '') +
      '</div></div>').join('');
  }
  function renderZones() {
    const c = lockerStatusCounts();
    const q = ($('wallLockerSearch').value || '').trim();
    $('zoneSummary').innerHTML =
      '<div class="summary-tile"><strong>' + c.Available + '</strong><span>Available</span></div>' +
      '<div class="summary-tile"><strong>' + (c.Occupied + c.Reserved) + '</strong><span>In Use</span></div>' +
      '<div class="summary-tile"><strong>' + c.Maintenance + '</strong><span>Maintenance</span></div>';
    if (q) { $('zoneList').innerHTML = searchLockerResults(q); return; }
    $('zoneList').innerHTML = db.zones.map((z) => {
      const list = db.lockers.filter((l) => l.zoneId === z.id);
      const bySize = { Small: 0, Medium: 0, Large: 0 };
      list.forEach((l) => { if (l.status === 'Available') bySize[l.size]++; });
      const free = bySize.Small + bySize.Medium + bySize.Large;
      const pct = list.length ? Math.round((free / list.length) * 100) : 0;
      return '<button type="button" class="zone-card" data-act="open-wall" data-id="' + esc(z.id) + '">' +
        '<div class="zone-top"><div class="zone-icon" aria-hidden="true">' + (ZONE_ICONS[z.icon] || '') + '</div>' +
        '<div><div class="zone-name">' + esc(z.name) + '</div><div class="zone-sub">' + esc(z.tag) + ' · ' + free + ' of ' + list.length + ' free</div></div>' +
        '<span class="zone-arrow">›</span></div>' +
        '<div class="zone-breakdown">' + ['Small', 'Medium', 'Large'].map((size) =>
          '<div class="size-pill' + (bySize[size] === 0 ? ' zero' : '') + '"><b>' + bySize[size] + '</b><small>' + size + ' · ' + rupee(db.settings.prices[size]) + '</small></div>').join('') +
        '</div><div class="zone-progress"><i style="width:' + pct + '%"></i></div></button>';
    }).join('');
  }
  function renderWall() {
    const zone = getZone(ui.wallZoneId) || db.zones[0];
    if (!zone) return setStudentScreen('zones');
    ui.wallZoneId = zone.id;
    $('wallZoneName').textContent = zone.name;
    document.querySelectorAll('#sizeChips .chip').forEach((b) => b.classList.toggle('active', b.dataset.size === ui.sizeFilter));
    document.querySelectorAll('#availChips .chip').forEach((b) => b.classList.toggle('active', b.dataset.avail === ui.availFilter));
    const q = ui.lockerQuery.trim();
    const list = db.lockers.filter((l) => l.zoneId === zone.id &&
      (ui.sizeFilter === 'All' || l.size === ui.sizeFilter) &&
      (ui.availFilter === 'All' || l.status === ui.availFilter) &&
      (!q || l.number.includes(q))).sort((a, b) => Number(a.number) - Number(b.number));
    $('lockerGrid').innerHTML = list.length ? list.map((l) =>
      '<button type="button" class="locker-door ' + esc(l.status.toLowerCase()) + '" data-act="select-locker" data-id="' + esc(l.id) + '">' +
      '<span class="locker-num">' + esc(l.number) + '</span><span class="locker-size">' + esc(l.size) + '</span>' +
      '<span class="locker-rate">' + rupee(l.rate) + '/hr</span><span class="locker-handle"></span></button>').join('')
      : '<div class="empty-state" style="grid-column:1/-1"><strong>No matching lockers</strong>Adjust the search or filters.</div>';
    const p = db.settings.prices;
    $('rateNote').textContent = 'Rates: Small ' + rupee(p.Small) + '/hr · Medium ' + rupee(p.Medium) + '/hr · Large ' + rupee(p.Large) + '/hr · Max ' + db.settings.maxDuration + ' hours';
  }
  function activeBookingCount() {
    const sid = currentStudent().id;
    return db.bookings.filter((b) => b.studentId === sid && (b.status === 'Active' || b.status === 'Upcoming')).length;
  }
  function hasOverlap(lockerId, start, end) {
    const s = new Date(start).getTime(), e = new Date(end).getTime();
    return db.bookings.some((b) => b.lockerId === lockerId && (b.status === 'Active' || b.status === 'Upcoming') &&
      s < new Date(b.endAt).getTime() && e > new Date(b.startAt).getTime());
  }
  function openBookingModal(locker) {
    if (activeBookingCount() >= db.settings.maxBookings) {
      toast('Maximum ' + db.settings.maxBookings + ' active/upcoming bookings allowed.', true); return;
    }
    if (locker.status !== 'Available') { toast('Locker #' + locker.number + ' is ' + locker.status.toLowerCase() + '.', true); return; }
    const max = db.settings.maxDuration;
    const opts = Array.from({ length: max }, (_, i) => '<option value="' + (i + 1) + '">' + (i + 1) + ' hour' + (i ? 's' : '') + '</option>').join('');
    openModal(
      '<button type="button" class="modal-close" data-act="close-modal" aria-label="Close">×</button>' +
      '<div class="eyebrow">BOOK A LOCKER</div><h3 class="sheet-title">Locker #' + esc(locker.number) + '</h3>' +
      '<p class="sheet-sub">' + esc(locker.zoneName) + ' · ' + esc(locker.size) + ' · ' + rupee(locker.rate) + '/hour</p>' +
      '<label class="field"><span>Booking Type</span><select id="bookType"><option value="Instant">Book Now (start immediately)</option><option value="Reservation">Reserve for Later</option></select></label>' +
      '<div id="reserveWhen" class="hidden" style="margin-top:10px"><label class="field"><span>Reservation Date &amp; Time</span><input type="datetime-local" id="bookStart" /></label></div>' +
      '<label class="field" style="margin-top:10px"><span>Rental Duration (max ' + max + ' hrs)</span><select id="bookDuration">' + opts + '</select></label>' +
      '<div class="fee-box" style="margin-top:12px"><span>Estimated Rental Price</span><strong id="bookEstimate">' + rupee(locker.rate) + '</strong></div>' +
      '<p class="sheet-sub" style="margin-bottom:0">Rules: max ' + db.settings.maxBookings + ' active bookings, max ' + max + ' hours, no past date, no overlapping bookings. Payment is simulated.</p>' +
      '<button type="button" class="btn btn-primary btn-block" id="confirmBookingBtn" data-id="' + esc(locker.id) + '">Confirm Booking</button>'
    );
    const startInput = $('bookStart');
    const minDate = new Date(Date.now() + 10 * 60000);
    startInput.min = new Date(minDate.getTime() - minDate.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    startInput.value = startInput.min;
    const updateEst = () => {
      const hours = Number($('bookDuration').value);
      $('bookEstimate').textContent = rupee(hours * locker.rate);
    };
    $('bookDuration').addEventListener('change', updateEst);
    $('bookType').addEventListener('change', () => $('reserveWhen').classList.toggle('hidden', $('bookType').value !== 'Reservation'));
    $('confirmBookingBtn').addEventListener('click', () => confirmBooking(locker.id));
  }
  function confirmBooking(lockerId) {
    const locker = getLocker(lockerId);
    const type = $('bookType').value;
    const hours = Number($('bookDuration').value);
    const max = db.settings.maxDuration;
    if (!locker || locker.status !== 'Available') { closeModal(); renderWall(); toast('This locker is no longer available.', true); return; }
    if (activeBookingCount() >= db.settings.maxBookings) { toast('Booking limit reached.', true); return; }
    if (hours < 1 || hours > max) { toast('Duration must be between 1 and ' + max + ' hours.', true); return; }
    let startAt = new Date();
    if (type === 'Reservation') {
      const val = $('bookStart').value;
      if (!val) { toast('Choose a reservation date and time.', true); return; }
      startAt = new Date(val);
      if (startAt.getTime() <= Date.now()) { toast('Please choose a future date and time.', true); return; }
    }
    const endAt = new Date(startAt.getTime() + hours * 3600000);
    if (hasOverlap(locker.id, startAt.toISOString(), endAt.toISOString())) {
      toast('This locker already has an overlapping booking.', true); return;
    }
    const b = {
      id: uid('LB'), studentId: currentStudent().id, lockerId: locker.id, lockerNumber: locker.number,
      zoneName: locker.zoneName, size: locker.size, rate: locker.rate, type,
      status: type === 'Reservation' ? 'Upcoming' : 'Active',
      startAt: startAt.toISOString(), endAt: endAt.toISOString(), durationHours: hours,
      totalFee: hours * locker.rate, accessPin: genPin(),
      isOpen: false, wrongAttempts: 0, pinBlockedUntil: null,
      paymentStatus: 'Pending', paymentId: null, createdAt: nowIso(), endedAt: null,
      refundAmount: 0, warnedSoon: false, warnedExpired: false, feedbackGiven: false
    };
    locker.status = type === 'Reservation' ? 'Reserved' : 'Occupied';
    db.bookings.push(b);
    db.payments.push({ id: uid('TXN'), bookingId: b.id, studentId: b.studentId,
      amount: b.totalFee, method: 'Awaiting', status: 'Pending', createdAt: nowIso() });
    notify('student:' + b.studentId, 'Booking ' + b.id + ' created for Locker #' + b.number + '. Complete payment to activate.', 'booking');
    notify('admin', 'New ' + type.toLowerCase() + ' booking ' + b.id + ' (Locker #' + b.number + ').', 'booking');
    saveDB(); updateBellBadges();
    openModal(
      '<div class="eyebrow">BOOKING CONFIRMED</div><h3 class="sheet-title">Locker #' + esc(b.lockerNumber) + '</h3>' +
      '<p class="sheet-sub">' + esc(b.zoneName) + ' · ' + esc(b.type) + ' · ' + esc(fmtTime(b.startAt)) + ' · ' + hours + ' hr</p>' +
      '<div style="text-align:center">' + demoQR(b.id + b.accessPin) +
      '<div class="pin-display"><small>Your 4-Digit Access PIN</small><div class="pin-digits">' + esc(b.accessPin) + '</div>' +
      '<div class="pin-note">Complete the simulated payment to use this locker.</div></div></div>' +
      '<div class="sheet-actions"><button type="button" class="btn btn-outline" data-act="close-modal">Close</button>' +
      '<button type="button" class="btn btn-primary" data-act="pay-now" data-id="' + esc(b.id) + '">Pay Now</button></div>'
    );
    toast('Booking ' + b.id + ' created');
  }
  function openPaymentModal(bookingId, extraAmount, purpose) {
    const b = getBooking(bookingId);
    if (!b) return;
    const amount = extraAmount != null ? extraAmount : b.totalFee;
    const methods = PAYMENT_METHODS.map((m, i) =>
      '<label class="pay-option"><input type="radio" name="payMethod" value="' + esc(m) + '"' + (i === 0 ? ' checked' : '') + ' /> ' + esc(m) + '</label>').join('');
    openModal(
      '<button type="button" class="modal-close" data-act="close-modal" aria-label="Close">×</button>' +
      '<div class="eyebrow">SIMULATED PAYMENT</div><h3 class="sheet-title">' + esc(purpose || 'Pay for Locker #' + b.lockerNumber) + '</h3>' +
      '<div class="book-summary"><div><small>Locker</small><b>#' + esc(b.lockerNumber) + ' · ' + esc(b.zoneName) + '</b></div>' +
      '<div><small>Duration</small><b>' + b.durationHours + ' hour' + (b.durationHours > 1 ? 's' : '') + '</b></div>' +
      '<div><small>Hourly Price</small><b>' + rupee(b.rate) + '/hr</b></div><div><small>Total Amount</small><b>' + rupee(amount) + '</b></div></div>' +
      '<div class="field"><span>Payment Method (demo only)</span><div class="pay-options">' + methods + '</div></div>' +
      '<label class="checkbox-row" style="margin-top:10px"><input type="checkbox" id="simulateFail" /> Simulate a failed payment (for demo)</label>' +
      '<p class="sheet-sub" style="margin:10px 0 0">No real money or banking details are collected.</p>' +
      '<button type="button" class="btn btn-primary btn-block" id="paySubmitBtn" data-id="' + esc(b.id) + '" data-amount="' + amount + '" data-purpose="' + esc(purpose || '') + '">Pay ' + rupee(amount) + '</button>'
    );
    $('paySubmitBtn').addEventListener('click', () => submitPayment(b.id, amount, purpose));
  }
  function submitPayment(bookingId, amount, purpose) {
    const b = getBooking(bookingId);
    if (!b) return;
    const method = (document.querySelector('input[name="payMethod"]:checked') || {}).value || 'UPI';
    const fail = $('simulateFail') && $('simulateFail').checked;
    closeModal();
    showLoading('Processing ' + method + ' payment...', () => {
      if (fail) {
        let p = db.payments.find((x) => x.bookingId === b.id && x.status === 'Pending' && !purpose);
        if (p) { p.status = 'Failed'; p.method = method; } else db.payments.push({ id: uid('TXN'), bookingId: b.id, studentId: b.studentId, amount, method, status: 'Failed', createdAt: nowIso() });
        b.paymentStatus = 'Failed';
        notify('student:' + b.studentId, 'Payment failed for ' + b.id + '. Please try again.', 'payment');
        saveDB(); updateBellBadges(); renderStudentScreen();
        openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
          '<div class="eyebrow">PAYMENT FAILED</div><h3 class="sheet-title">Transaction could not be completed</h3>' +
          '<p class="sheet-sub">No amount was charged. You can retry with another demo method.</p>' +
          '<div class="sheet-actions"><button type="button" class="btn btn-outline" data-act="close-modal">Close</button>' +
          '<button type="button" class="btn btn-primary" data-act="pay-now" data-id="' + esc(b.id) + '">Retry Payment</button></div>');
        toast('Payment failed (simulated)', true);
        return;
      }
      const isCash = method === 'Cash at Counter';
      const status = isCash ? 'Pending' : 'Success';
      if (purpose === 'Extend Time') {
        b.endAt = new Date(new Date(b.endAt).getTime() + Number(amount / b.rate) * 3600000).toISOString();
        b.durationHours = Math.ceil(minsBetween(b.startAt, b.endAt) / 60);
        db.payments.push({ id: uid('TXN'), bookingId: b.id, studentId: b.studentId, amount, method, status, createdAt: nowIso() });
      } else {
        let p = db.payments.find((x) => x.bookingId === b.id && x.status === 'Pending');
        if (p) { p.status = status; p.method = method; p.amount = amount; p.createdAt = nowIso(); }
        else db.payments.push({ id: uid('TXN'), bookingId: b.id, studentId: b.studentId, amount, method, status, createdAt: nowIso() });
      }
      b.paymentStatus = status;
      notify('student:' + b.studentId, isCash
        ? 'Cash payment is pending. Confirm at the campus counter.'
        : 'Payment successful (' + rupee(amount) + ') for ' + b.id + '.', 'payment');
      notify('admin', (isCash ? 'Pending cash payment' : 'Payment received') + ' ' + rupee(amount) + ' for ' + b.id + '.', 'payment');
      saveDB(); updateBellBadges(); renderStudentScreen();
      openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
        '<div class="eyebrow">' + (isCash ? 'PAYMENT PENDING' : 'PAYMENT SUCCESSFUL') + '</div>' +
        '<h3 class="sheet-title">' + (isCash ? 'Pay at the campus counter' : rupee(amount) + ' paid') + '</h3>' +
        '<p class="sheet-sub">' + esc(method) + ' · Booking ' + esc(b.id) + ' · Locker #' + esc(b.lockerNumber) +
        (isCash ? ' · Use "Confirm Cash Paid" once settled.' : ' · Your digital pass is ready.') + '</p>' +
        '<div style="text-align:center">' + demoQR(b.id + b.accessPin) + '</div>' +
        '<div class="sheet-actions"><button type="button" class="btn btn-outline" data-act="close-modal">Close</button>' +
        '<button type="button" class="btn btn-primary" data-act="download-receipt" data-id="' + esc((db.payments.find((p) => p.bookingId === b.id) || {}).id || '') + '">Download PDF Receipt</button></div>');
      toast(isCash ? 'Payment marked pending' : 'Payment successful!');
    });
  }

  /* ---------- 5B. My Bookings, PIN security & locker hardware ---------- */
  const shownPins = {};
  function pinCell(b) {
    return '<div class="pin-chip">' + KEY_ICON + ' PIN: <b>' +
      (shownPins[b.id] ? esc(b.accessPin) : '••••') + '</b>' +
      '<button type="button" class="mini-link" data-act="toggle-pin" data-id="' + esc(b.id) + '">' +
      (shownPins[b.id] ? 'Hide' : 'Show') + '</button></div>';
  }
  function actionBtn(label, act, id, cls) {
    return '<button type="button" class="btn ' + (cls || 'btn-subtle') + ' btn-xs" data-act="' + act + '" data-id="' + esc(id) + '">' + esc(label) + '</button>';
  }
  function renderBookings() {
    const mine = myBookings();
    const counts = { Active: 0, Upcoming: 0, Completed: 0, Cancelled: 0 };
    mine.forEach((b) => { if (counts[b.status] != null) counts[b.status]++; });
    ['Active', 'Upcoming', 'Completed', 'Cancelled'].forEach((t) => { $('cnt' + t).textContent = String(counts[t]); });
    document.querySelectorAll('#bookingTabs .seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === ui.bookingTab));
    const list = mine.filter((b) => b.status === ui.bookingTab).sort((a, b) => new Date(b.startAt) - new Date(a.startAt));
    $('bookingList').innerHTML = list.length ? list.map(bookingCard).join('') :
      '<div class="card empty-state"><strong>No ' + ui.bookingTab.toLowerCase() + ' bookings</strong>' +
      (ui.bookingTab === 'Active' ? 'Book a green locker to get started.' : 'Bookings in this category will appear here.') + '</div>';
  }
  function bookingCard(b) {
    const live = liveTimerText(b);
    const canCancel = (b.status === 'Upcoming' || (b.status === 'Active' && minsBetween(b.startAt) < 60));
    let buttons = '';
    if (b.status === 'Active') {
      buttons += b.paymentStatus !== 'Success'
        ? actionBtn('Pay Now', 'pay-now', b.id, 'btn-primary') : '';
      buttons += actionBtn(b.isOpen ? 'Lock Locker' : 'Unlock Locker', b.isOpen ? 'lock-locker' : 'unlock-locker', b.id, b.isOpen ? 'btn-outline' : 'btn-primary');
      buttons += actionBtn('Show QR Code', 'show-qr', b.id);
      buttons += actionBtn('Extend Time', 'extend-booking', b.id);
      buttons += actionBtn('Forgot PIN', 'forgot-pin', b.id);
      buttons += actionBtn('End Rental', 'end-rental', b.id, 'btn-success');
      if (canCancel) buttons += actionBtn('Cancel Booking', 'cancel-booking', b.id, 'btn-danger');
      buttons += actionBtn('Report Problem', 'report-problem', b.id);
    } else if (b.status === 'Upcoming') {
      buttons += b.paymentStatus !== 'Success' ? actionBtn('Pay Now', 'pay-now', b.id, 'btn-primary') : '';
      buttons += actionBtn('Show QR Code', 'show-qr', b.id);
      buttons += actionBtn('Cancel Booking', 'cancel-booking', b.id, 'btn-danger');
      buttons += actionBtn('Report Problem', 'report-problem', b.id);
    } else if (b.status === 'Completed') {
      buttons += !b.feedbackGiven ? actionBtn('Rate & Review', 'give-feedback', b.id, 'btn-primary') : '';
      buttons += actionBtn('Download Receipt', 'download-receipt', (db.payments.find((p) => p.bookingId === b.id && p.status === 'Success') || {}).id || '');
      buttons += actionBtn('Report Problem', 'report-problem', b.id);
    } else {
      buttons += actionBtn('View Details', 'booking-detail', b.id);
    }
    return '<div class="rental-card">' +
      '<div class="rental-top"><div class="rental-door">' + esc(b.lockerNumber) + '</div>' +
      '<div><div class="rental-title">Locker #' + esc(b.lockerNumber) + ' · ' + esc(b.zoneName) + '</div>' +
      '<div class="rental-sub">' + esc(b.id) + ' · ' + esc(b.size) + ' · ' + esc(b.type) + '</div></div>' +
      '<span class="status-tag ' + esc(b.status.toLowerCase()) + '">' + esc(b.status) + '</span></div>' +
      '<div class="rental-meta">' +
        '<div><small>' + (b.status === 'Upcoming' ? 'Reserved From' : 'Start Time') + '</small><b>' + esc(fmtTime(b.startAt)) + '</b></div>' +
        '<div><small>' + (b.status === 'Upcoming' ? 'Reserved Until' : 'End Time') + '</small><b>' + esc(fmtTime(b.endAt)) + '</b></div>' +
        '<div><small>Payment</small><b>' + esc(b.paymentStatus) + '</b></div>' +
        '<div><small>Rental Amount</small><b>' + esc(live.amount) + '</b></div>' +
      '</div>' + pinCell(b) +
      (b.status === 'Active' ? '<div class="timer-line"><span class="pulse-dot"></span>' +
        'Elapsed <b data-live="elapsed" data-booking="' + esc(b.id) + '">' + esc(live.elapsed) + '</b>' +
        ' · Remaining <b data-live="remaining" data-booking="' + esc(b.id) + '">' + esc(live.remaining) + '</b></div>' : '') +
      '<div class="btn-row">' + buttons + '</div></div>';
  }
  function openPinModal(bookingId) {
    const b = getBooking(bookingId);
    if (!b || b.status !== 'Active') return;
    if (b.pinBlockedUntil && b.pinBlockedUntil > Date.now()) {
      const mins = Math.ceil((b.pinBlockedUntil - Date.now()) / 60000);
      openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
        '<div class="eyebrow">PIN LOCKED</div><h3 class="sheet-title">Too many wrong attempts</h3>' +
        '<p class="sheet-sub">PIN entry is blocked for ' + mins + ' more minute(s). Use Forgot PIN with OTP to recover access.</p>' +
        '<button type="button" class="btn btn-primary btn-block" data-act="forgot-pin" data-id="' + esc(b.id) + '">Forgot PIN (OTP Recovery)</button>');
      return;
    }
    openModal(
      '<button type="button" class="modal-close" data-act="close-modal" aria-label="Close">×</button>' +
      '<div class="eyebrow">SIMULATED HARDWARE</div><h3 class="sheet-title">Unlock Locker #' + esc(b.lockerNumber) + '</h3>' +
      '<p class="sheet-sub">Enter your 4-digit PIN to open the door. Unlocking does not end the rental. ' + (3 - b.wrongAttempts) + ' attempt(s) left.</p>' +
      '<label class="field"><span>4-Digit Access PIN</span><div class="input-icon-wrap">' +
        '<input type="password" id="unlockPinInput" class="pin-input" inputmode="numeric" maxlength="4" placeholder="••••" />' +
        '<button type="button" class="reveal-btn" data-act="toggle-pin-input">Show</button></div></label>' +
      '<p class="form-msg" id="pinMsg" role="alert"></p>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="verify-pin" data-id="' + esc(b.id) + '">Unlock Locker</button>' +
      '<button type="button" class="btn btn-subtle btn-block" data-act="forgot-pin" data-id="' + esc(b.id) + '">Forgot PIN? Recover with OTP</button>'
    );
    const inp = $('unlockPinInput'); if (inp) inp.focus();
  }
  function verifyPin(bookingId) {
    const b = getBooking(bookingId);
    const inp = $('unlockPinInput');
    if (!b || !inp) return;
    if (inp.value.trim() !== b.accessPin) {
      b.wrongAttempts++;
      db.accessLog.unshift({ id: uid('AL'), bookingId: b.id, studentId: b.studentId, lockerNumber: b.lockerNumber, action: 'Wrong PIN', createdAt: nowIso() });
      if (b.wrongAttempts >= 3) {
        b.pinBlockedUntil = Date.now() + 5 * 60000;
        b.wrongAttempts = 0;
        saveDB(); closeModal();
        toast('3 wrong attempts — PIN entry blocked for 5 minutes.', true);
        openPinModal(b.id);
      } else {
        saveDB();
        $('pinMsg').textContent = 'Incorrect PIN. ' + (3 - b.wrongAttempts) + ' attempt(s) remaining.';
        inp.value = ''; inp.focus();
      }
      return;
    }
    b.wrongAttempts = 0; b.pinBlockedUntil = null; b.isOpen = true;
    db.accessLog.unshift({ id: uid('AL'), bookingId: b.id, studentId: b.studentId, lockerNumber: b.lockerNumber, action: 'Unlock', createdAt: nowIso() });
    saveDB(); closeModal(); renderStudentScreen(); showDoorAnimation('open', b);
  }
  function lockLocker(bookingId) {
    const b = getBooking(bookingId);
    if (!b || b.status !== 'Active') return;
    b.isOpen = false;
    db.accessLog.unshift({ id: uid('AL'), bookingId: b.id, studentId: b.studentId, lockerNumber: b.lockerNumber, action: 'Lock', createdAt: nowIso() });
    saveDB(); renderStudentScreen(); showDoorAnimation('closed', b);
  }
  function showDoorAnimation(state, b) {
    const open = state === 'open';
    openModal(
      '<div class="eyebrow">LOCKER HARDWARE (SIMULATED)</div>' +
      '<h3 class="sheet-title">' + (open ? 'Opening' : 'Closing') + ' Locker #' + esc(b.lockerNumber) + '</h3>' +
      '<p class="sheet-sub">' + (open ? 'Door unlocked. Remember to lock it after use.' : 'Door securely locked. Your rental is still active.') + '</p>' +
      '<div class="door-stage" id="doorStage"><div class="door-frame"><div class="door-inside">✓</div>' +
      '<div class="door-panel" id="doorPanel">' + esc(b.lockerNumber) + '</div></div></div>' +
      '<p class="sheet-sub" style="text-align:center;margin-bottom:0">' + (open ? 'Door Open' : 'Door Locked') + ' · Rental continues until End Rental</p>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="close-modal">Done</button>'
    );
    setTimeout(() => { const st = $('doorStage'); if (st && open) st.classList.add('open'); }, 160);
    toast(open ? 'Locker #' + b.lockerNumber + ' unlocked' : 'Locker #' + b.lockerNumber + ' locked');
  }
  function openForgotPinModal(bookingId) {
    const b = getBooking(bookingId);
    if (!b) return;
    const s = currentStudent();
    const otp = genOtp();
    ui.otpDemo = { bookingId: b.id, otp };
    openModal(
      '<button type="button" class="modal-close" data-act="close-modal">×</button>' +
      '<div class="eyebrow">PIN RECOVERY</div><h3 class="sheet-title">Forgot PIN</h3>' +
      '<p class="sheet-sub">Verify with a simulated OTP sent to ' + esc(s.mobile) + ' / ' + esc(s.email) + '.</p>' +
      '<div class="otp-banner">Demo OTP: <strong>' + otp + '</strong></div>' +
      '<label class="field" style="margin-top:12px"><span>6-Digit OTP</span><input type="text" id="recoverOtp" inputmode="numeric" maxlength="6" placeholder="Enter OTP" /></label>' +
      '<p class="form-msg" id="recoverMsg"></p>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="verify-recover" data-id="' + esc(b.id) + '">Verify &amp; Show PIN</button>'
    );
  }
  function verifyPinRecovery(bookingId) {
    const b = getBooking(bookingId);
    if (!ui.otpDemo || ui.otpDemo.bookingId !== bookingId) return;
    if ($('recoverOtp').value.trim() !== ui.otpDemo.otp) { $('recoverMsg').textContent = 'Incorrect OTP.'; return; }
    b.wrongAttempts = 0; b.pinBlockedUntil = null;
    ui.otpDemo = null; shownPins[b.id] = true;
    saveDB(); renderStudentScreen();
    openModal('<div class="eyebrow">PIN RECOVERED</div><h3 class="sheet-title">Locker #' + esc(b.lockerNumber) + '</h3>' +
      '<div class="pin-display"><small>Access PIN</small><div class="pin-digits">' + esc(b.accessPin) + '</div></div>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="close-modal">Done</button>');
    toast('PIN recovered');
  }
  function openExtendModal(bookingId) {
    const b = getBooking(bookingId);
    if (!b || b.status !== 'Active') return;
    const used = Math.max(1, Math.ceil(minsBetween(b.startAt) / 60));
    const maxExtra = db.settings.maxDuration - used;
    if (maxExtra < 1) { toast('Maximum rental duration of ' + db.settings.maxDuration + ' hours reached.', true); return; }
    const opts = [1, 2, 4].filter((h) => h <= maxExtra).map((h) => '<option value="' + h + '">' + h + ' hour' + (h > 1 ? 's' : '') + ' · ' + rupee(h * b.rate) + '</option>').join('');
    openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
      '<div class="eyebrow">EXTEND RENTAL</div><h3 class="sheet-title">Extend Locker #' + esc(b.lockerNumber) + '</h3>' +
      '<p class="sheet-sub">Used ' + used + ' hr(s) of max ' + db.settings.maxDuration + ' hrs. Choose extra time (simulated payment).</p>' +
      '<label class="field"><span>Additional Hours</span><select id="extendHours">' + opts + '</select></label>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="extend-pay" data-id="' + esc(b.id) + '" style="margin-top:14px">Continue to Payment</button>');
  }
  function endRental(bookingId) {
    const b = getBooking(bookingId);
    if (!b || b.status !== 'Active') return;
    confirmPopup('End Rental?', 'Locker #' + b.lockerNumber + ' will be freed and the booking moved to Completed.', () => {
      const used = hoursUsed(b.startAt);
      b.status = 'Completed'; b.endAt = nowIso(); b.endedAt = b.endAt; b.isOpen = false;
      const l = getLocker(b.lockerId); if (l) l.status = 'Available';
      db.accessLog.unshift({ id: uid('AL'), bookingId: b.id, studentId: b.studentId, lockerNumber: b.lockerNumber, action: 'End Rental', createdAt: nowIso() });
      const p = db.payments.find((x) => x.bookingId === b.id && x.status === 'Pending');
      if (p) { p.status = 'Success'; b.paymentStatus = 'Success'; }
      notify('student:' + b.studentId, 'Rental completed for Locker #' + b.lockerNumber + '. Final duration: ' + used + ' hr(s).', 'booking');
      saveDB(); updateBellBadges(); renderStudentScreen();
      toast('Rental ended · ' + used + ' hr(s) · ' + rupee(used * b.rate));
    }, 'End Rental');
  }
  function cancelBooking(bookingId) {
    const b = getBooking(bookingId);
    if (!b) return;
    const eligible = b.status === 'Upcoming' || (b.status === 'Active' && minsBetween(b.startAt) < 60);
    if (!eligible) { toast('Cancellation window closed. Use End Rental instead.', true); return; }
    confirmPopup('Cancel Booking?', 'Cancel ' + b.id + ' for Locker #' + b.lockerNumber + '? Eligible bookings receive a simulated full refund.', () => {
      b.status = 'Cancelled'; b.isOpen = false;
      const l = getLocker(b.lockerId); if (l) l.status = 'Available';
      if (b.paymentStatus === 'Success') {
        db.payments.push({ id: uid('TXN'), bookingId: b.id, studentId: b.studentId, amount: b.totalFee,
          method: 'Simulated Refund', status: 'Refunded', createdAt: nowIso() });
        b.refundAmount = b.totalFee;
        notify('student:' + b.studentId, 'Booking ' + b.id + ' cancelled. Refund of ' + rupee(b.totalFee) + ' processed.', 'refund');
      } else notify('student:' + b.studentId, 'Booking ' + b.id + ' cancelled.', 'cancel');
      saveDB(); updateBellBadges(); renderStudentScreen();
      toast(b.refundAmount ? 'Booking cancelled · refund ' + rupee(b.refundAmount) : 'Booking cancelled');
    }, 'Cancel Booking');
  }
  function openReportModal(bookingId) {
    const b = getBooking(bookingId);
    openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
      '<div class="eyebrow">HELP DESK</div><h3 class="sheet-title">Report a Problem</h3>' +
      '<label class="field"><span>Locker Number</span><input type="text" id="cmpLocker" value="' + esc(b ? b.lockerNumber : '') + '" placeholder="e.g. 12" /></label>' +
      '<label class="field" style="margin-top:10px"><span>Complaint Type</span><select id="cmpType">' +
      COMPLAINT_TYPES.map((t) => '<option>' + esc(t) + '</option>').join('') + '</select></label>' +
      '<label class="field" style="margin-top:10px"><span>Description</span><textarea id="cmpDesc" placeholder="Describe the issue..."></textarea></label>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="submit-complaint" style="margin-top:12px">Submit Complaint</button>');
  }
  function submitComplaint() {
    const lockerNumber = $('cmpLocker').value.trim();
    const type = $('cmpType').value;
    const description = $('cmpDesc').value.trim();
    if (!lockerNumber || !description) { toast('Enter locker number and description.', true); return; }
    const c = { id: uid('CMP'), studentId: currentStudent().id, lockerNumber, type, description,
      status: 'Pending', reply: '', createdAt: nowIso() };
    db.complaints.unshift(c);
    notify('admin', 'New complaint ' + c.id + ' (' + type + ', Locker #' + lockerNumber + ').', 'complaint');
    notify('student:' + c.studentId, 'Complaint ' + c.id + ' submitted. Admin will reply soon.', 'complaint');
    saveDB(); updateBellBadges(); closeModal(); renderStudentScreen();
    toast('Complaint ' + c.id + ' submitted');
  }
  function openFeedbackModal(bookingId) {
    const b = getBooking(bookingId);
    if (!b) return;
    ui.selectedRating = 0;
    openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
      '<div class="eyebrow">YOUR FEEDBACK</div><h3 class="sheet-title">Rate Locker #' + esc(b.lockerNumber) + '</h3>' +
      '<p class="sheet-sub">Tell us about your experience at ' + esc(b.zoneName) + '.</p>' +
      '<div class="stars" id="starPicker">' + [1, 2, 3, 4, 5].map((n) =>
        '<button type="button" class="star-btn" data-act="pick-star" data-rating="' + n + '">★</button>').join('') + '</div>' +
      '<label class="field"><span>Review (optional)</span><textarea id="feedbackText" placeholder="What was good or what can improve?"></textarea></label>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="submit-feedback" data-id="' + esc(b.id) + '" style="margin-top:12px">Submit Review</button>');
  }
  function submitFeedback(bookingId) {
    const b = getBooking(bookingId);
    if (!b || !ui.selectedRating) { toast('Please select a star rating.', true); return; }
    db.feedback.unshift({ id: uid('FB'), studentId: b.studentId, bookingId: b.id, lockerNumber: b.lockerNumber,
      rating: ui.selectedRating, comment: $('feedbackText').value.trim(), createdAt: nowIso() });
    b.feedbackGiven = true;
    notify('admin', 'New ' + ui.selectedRating + '-star feedback for Locker #' + b.lockerNumber + '.', 'feedback');
    saveDB(); closeModal(); renderStudentScreen(); updateBellBadges();
    toast('Thank you for your feedback!');
  }

  /* ---------- 5C. Student Payments & Profile ---------- */
  function renderPayments() {
    const s = currentStudent();
    const list = db.payments.filter((p) => p.studentId === s.id).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const paid = list.filter((p) => p.status === 'Success').reduce((n, p) => n + p.amount, 0)
               - list.filter((p) => p.status === 'Refunded').reduce((n, p) => n + p.amount, 0);
    const pending = list.filter((p) => p.status === 'Pending').reduce((n, p) => n + p.amount, 0);
    $('paymentSummary').innerHTML =
      '<div class="stat-box good"><strong>' + rupee(paid) + '</strong><span>Total Paid</span></div>' +
      '<div class="stat-box warn"><strong>' + rupee(pending) + '</strong><span>Pending</span></div>';
    $('paymentList').innerHTML = list.length ? list.map((p) => {
      const b = getBooking(p.bookingId);
      let btns = '';
      if (p.status === 'Success' || p.status === 'Refunded') btns += actionBtn('PDF Receipt', 'download-receipt', p.id, 'btn-outline');
      if (p.status === 'Pending' || p.status === 'Failed') btns += actionBtn('Pay Now', 'pay-now', p.bookingId, 'btn-primary');
      if (p.status === 'Pending' && p.method === 'Cash at Counter') btns += actionBtn('Confirm Cash Paid', 'confirm-cash', p.id, 'btn-success');
      return '<div class="rental-card"><div class="rental-top"><div class="rental-door">' + esc(b ? b.lockerNumber : '—') + '</div>' +
        '<div><div class="rental-title">' + esc(p.id) + '</div><div class="rental-sub">' + esc(p.method) + ' · ' + esc(fmtTime(p.createdAt)) + '</div></div>' +
        '<span class="status-tag ' + esc(p.status.toLowerCase()) + '">' + esc(p.status) + '</span></div>' +
        '<div class="rental-meta"><div><small>Booking</small><b>' + esc(p.bookingId) + '</b></div>' +
        '<div><small>Amount</small><b>' + rupee(p.amount) + '</b></div></div>' +
        '<div class="btn-row">' + btns + '</div></div>';
    }).join('') : '<div class="card empty-state"><strong>No transactions yet</strong>Payments for your bookings appear here.</div>';
  }
  function renderProfile() {
    const s = currentStudent();
    if (!s) return setStudentScreen('auth');
    $('profileCard').innerHTML = avatarHTML(s, 'avatar') +
      '<div><div class="profile-name">' + esc(s.name) + '</div><div class="profile-roll">' + esc(s.rollNo) + ' · ' + esc(s.department) + '</div></div>';
    const mine = myBookings();
    const paid = db.payments.filter((p) => p.studentId === s.id && p.status === 'Success').reduce((n, p) => n + p.amount, 0)
               - db.payments.filter((p) => p.studentId === s.id && p.status === 'Refunded').reduce((n, p) => n + p.amount, 0);
    $('profileStats').innerHTML =
      '<div><strong>' + mine.length + '</strong><span>Total Bookings</span></div>' +
      '<div><strong>' + rupee(paid) + '</strong><span>Total Paid</span></div>' +
      '<div><strong>' + db.complaints.filter((c) => c.studentId === s.id).length + '</strong><span>Complaints</span></div>' +
      '<div><strong>' + db.feedback.filter((f) => f.studentId === s.id).length + '</strong><span>Reviews</span></div>';
  }
  function openEditProfileModal() {
    const s = currentStudent();
    openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
      '<div class="eyebrow">ACCOUNT</div><h3 class="sheet-title">Edit Profile</h3>' +
      '<label class="field"><span>Full Name</span><input type="text" id="epName" value="' + esc(s.name) + '" /></label>' +
      '<label class="field"><span>Department</span><select id="epDept">' +
      ['CSE', 'ECE', 'Mechanical', 'Civil', 'IT', 'Other'].map((d) => '<option' + (s.department === d ? ' selected' : '') + '>' + d + '</option>').join('') + '</select></label>' +
      '<label class="field"><span>Email</span><input type="email" id="epEmail" value="' + esc(s.email) + '" /></label>' +
      '<label class="field"><span>Mobile Number</span><input type="tel" id="epPhone" value="' + esc(s.mobile) + '" /></label>' +
      '<label class="field"><span>Profile Picture (optional, small image)</span><input type="file" id="epPhoto" accept="image/*" /></label>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="save-profile" style="margin-top:12px">Save Changes</button>');
  }
  function saveProfile() {
    const s = currentStudent();
    const name = $('epName').value.trim(), email = $('epEmail').value.trim().toLowerCase(), mobile = $('epPhone').value.trim();
    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !/^\d{10}$/.test(mobile)) {
      toast('Enter a valid name, email and 10-digit mobile.', true); return;
    }
    s.name = name; s.department = $('epDept').value; s.email = email; s.mobile = mobile;
    const file = $('epPhoto').files[0];
    if (file) {
      if (file.size > 700000) { toast('Please choose an image under 700 KB.', true); return; }
      const reader = new FileReader();
      reader.onload = () => { s.photo = reader.result; saveDB(); closeModal(); showShell(); renderProfile(); toast('Profile updated'); };
      reader.readAsDataURL(file);
      return;
    }
    saveDB(); closeModal(); showShell(); renderProfile(); toast('Profile updated');
  }
  function openChangePasswordModal() {
    openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
      '<div class="eyebrow">SECURITY</div><h3 class="sheet-title">Change Password</h3>' +
      '<label class="field"><span>Current Password</span><input type="password" id="cpCurrent" /></label>' +
      '<label class="field"><span>New Password</span><input type="password" id="cpNew" /></label>' +
      '<label class="field"><span>Confirm New Password</span><input type="password" id="cpConfirm" /></label>' +
      '<p class="form-msg" id="cpMsg"></p>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="save-password">Update Password</button>');
  }
  async function saveNewPassword() {
    const s = currentStudent();
    const cur = $('cpCurrent').value, nw = $('cpNew').value, cf = $('cpConfirm').value;
    if (!(await verifyPassword(cur, s.salt, s.passwordHash))) { $('cpMsg').textContent = 'Current password is incorrect.'; return; }
    if (nw.length < 4) { $('cpMsg').textContent = 'New password must be at least 4 characters.'; return; }
    if (nw !== cf) { $('cpMsg').textContent = 'New passwords do not match.'; return; }
    s.passwordHash = await hashPassword(nw, s.salt);
    saveDB(); closeModal(); toast('Password changed');
  }
  function openMyComplaintsModal() {
    const mine = db.complaints.filter((c) => c.studentId === currentStudent().id);
    openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
      '<div class="eyebrow">HELP DESK</div><h3 class="sheet-title">My Complaints</h3>' +
      '<div class="btn-row" style="margin:0 0 12px"><button type="button" class="btn btn-outline btn-sm" data-act="report-problem">New Complaint</button></div>' +
      (mine.length ? mine.map((c) => '<div class="rental-card" style="padding:12px"><div class="rental-top"><b>' + esc(c.id) + ' · ' + esc(c.type) + '</b>' +
        '<span class="status-tag ' + esc(c.status.toLowerCase().replace(' ', '')) + '">' + esc(c.status) + '</span></div>' +
        '<p class="sheet-sub" style="margin:8px 0 4px">Locker #' + esc(c.lockerNumber) + ': ' + esc(c.description) + '</p>' +
        (c.reply ? '<div class="otp-banner" style="text-align:left">Admin reply: ' + esc(c.reply) + '</div>' : '<small style="color:var(--ink-2)">Awaiting admin reply</small>') +
        '</div>').join('') : '<div class="empty-state"><strong>No complaints</strong>You have not raised any issue yet.</div>'));
  }
  function openInfoModal(which) {
    if (which === 'help') {
      openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
        '<div class="eyebrow">SUPPORT</div><h3 class="sheet-title">Help &amp; Support</h3>' +
        '<p class="sheet-sub">1. Choose a zone and a green locker.<br>2. Book Now or Reserve for Later, then complete the simulated payment.<br>' +
        '3. Use your 4-digit PIN or QR pass to Unlock / Lock as many times as needed.<br>4. Press End Rental to finish and free the locker.<br>' +
        '5. Raise a complaint from My Bookings if a locker misbehaves.</p>' +
        '<button type="button" class="btn btn-outline btn-block" data-act="report-problem">Submit a Complaint</button>');
    } else {
      openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
        '<div class="eyebrow">FINAL SEMESTER PROJECT</div><h3 class="sheet-title">About LockerBox</h3>' +
        '<p class="sheet-sub">LockerBox — Smart Campus Digital Locker Management System.<br><br>' +
        'Built with HTML, CSS and Vanilla JavaScript. All data (students, zones, lockers, bookings, simulated payments, complaints and feedback) is stored in browser localStorage.<br><br>' +
        'Passwords use Web Crypto SHA-256 hashing; PINs and OTPs are randomly generated with Web Crypto. Payments, OTP, QR passes and locker hardware are simulated for demonstration.</p>');
    }
  }

  /* -------------------- 6. ADMIN SCREENS -------------------- */
  function adminHead(title, sub, right) {
    return '<div class="admin-head"><div><div class="eyebrow">ADMIN CONSOLE</div><h2>' + esc(title) + '</h2><p>' + esc(sub) + '</p></div>' + (right || '') + '</div>';
  }
  function monthlyRevenue() {
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ key: d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'),
        label: d.toLocaleString(undefined, { month: 'short' }), amount: 0 });
    }
    db.payments.forEach((p) => {
      if (p.status !== 'Success' && p.status !== 'Refunded') return;
      const key = new Date(p.createdAt).getFullYear() + '-' + String(new Date(p.createdAt).getMonth() + 1).padStart(2, '0');
      const m = months.find((x) => x.key === key);
      if (m) m.amount += (p.status === 'Refunded' ? -Number(p.amount || 0) : Number(p.amount || 0));
    });
    return months;
  }
  function renderAdminDashboard() {
    const c = lockerStatusCounts();
    const active = db.bookings.filter((b) => b.status === 'Active').length;
    const complaints = db.complaints.filter((x) => x.status !== 'Resolved').length;
    const avg = db.feedback.length ? (db.feedback.reduce((s, f) => s + f.rating, 0) / db.feedback.length).toFixed(1) : '—';
    $('admin-dashboard').innerHTML = adminHead('Dashboard', 'Live overview of campus locker operations.') +
      '<div class="admin-grid">' +
      metric('Total Students', db.students.length, 'accent') + metric('Total Lockers', db.lockers.length, '') +
      metric('Available', c.Available, 'good') + metric('Occupied', c.Occupied, 'warn') +
      metric('Reserved', c.Reserved, 'accent') + metric('Maintenance', c.Maintenance, 'bad') +
      metric('Active Bookings', active, '') + metric('Total Revenue', rupee(totalPaid()), 'good') +
      metric('Pending Complaints', complaints, 'bad') + '</div>' +
      '<div class="chart-row"><div class="chart-card"><h3>Monthly Revenue (₹)</h3><div class="chart-wrap" id="revenueChart"></div></div>' +
      '<div class="chart-card"><h3>Locker Availability</h3><div class="chart-wrap" id="availabilityChart"></div></div></div>' +
      '<div class="chart-row"><div class="panel-card"><h3>Recent Bookings</h3>' +
      table(['Booking ID', 'Student', 'Locker', 'Status', 'Amount'], db.bookings.slice(-6).reverse().map((b) =>
        [esc(b.id), esc(studentName(b.studentId)), '#' + esc(b.lockerNumber), chip(b.status), rupee(b.totalFee)])) + '</div>' +
      '<div class="panel-card"><h3>Feedback &amp; Ratings <span class="stars-admin" style="font-size:12px">★ ' + avg + '</span></h3>' +
      (db.feedback.length ? db.feedback.slice(0, 4).map((f) =>
        '<div class="notif-item"><b>' + '★'.repeat(f.rating) + ' ' + esc(studentName(f.studentId)) + '</b>' +
        '<small>Locker #' + esc(f.lockerNumber) + ' · ' + esc(f.comment || 'No comment') + '</small></div>').join('')
        : '<div class="empty-state">No feedback yet</div>') + '</div></div>';
    drawCharts();
  }
  function metric(label, value, cls) {
    return '<div class="admin-card ' + cls + '"><div class="metric-label">' + esc(label) + '</div><span class="metric-value">' + esc(value) + '</span></div>';
  }
  function chip(text) {
    return '<span class="chip-small ' + esc(String(text).toLowerCase().replace(' ', '')) + '">' + esc(text) + '</span>';
  }
  function table(headers, rows, emptyText) {
    if (!rows.length) return '<div class="empty-state"><strong>' + esc(emptyText || 'No records found') + '</strong></div>';
    return '<div class="table-wrap"><table class="data-table"><thead><tr>' + headers.map((h) => '<th>' + esc(h) + '</th>').join('') +
      '</tr></thead><tbody>' + rows.map((r) => '<tr>' + r.map((cell) => '<td>' + cell + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
  }
  function drawCharts() {
    const revEl = $('revenueChart'), avEl = $('availabilityChart');
    if (!revEl || !avEl) return;
    const months = monthlyRevenue();
    const c = lockerStatusCounts();
    const colors = { Available: '#0d8761', Occupied: '#d24550', Reserved: '#2563eb', Maintenance: '#c77716' };
    if (window.Chart) {
      Object.values(chartInstances).forEach((ch) => ch.destroy());
      chartInstances = {};
      const canvasFor = (container) => {
        const canvas = document.createElement("canvas");
        container.replaceChildren(canvas);
        return canvas;
      };
      chartInstances.rev = new window.Chart(canvasFor(revEl), {
        type: 'bar',
        data: { labels: months.map((m) => m.label), datasets: [{ label: 'Revenue (₹)', data: months.map((m) => m.amount),
          backgroundColor: '#2454e6', borderRadius: 7, maxBarThickness: 38 }] },
        options: { animation: false, color: getComputedStyle(document.documentElement).getPropertyValue("--ink-2").trim(), responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
      });
      chartInstances.av = new window.Chart(canvasFor(avEl), {
        type: 'doughnut',
        data: { labels: Object.keys(c), datasets: [{ data: Object.values(c),
          backgroundColor: Object.keys(c).map((k) => colors[k]), borderWidth: 0 }] },
        options: { animation: false, color: getComputedStyle(document.documentElement).getPropertyValue("--ink-2").trim(), responsive: true, maintainAspectRatio: false, cutout: '62%', plugins: { legend: { position: 'bottom' } } }
      });
      return;
    }
    // Offline fallback charts using plain CSS
    const max = Math.max(1, ...months.map((m) => m.amount));
    revEl.innerHTML = '<div class="fallback-bars">' + months.map((m) =>
      '<div style="height:' + Math.max(4, Math.round((m.amount / max) * 100)) + '%" title="' + m.label + ': ₹' + m.amount + '"><span>' + m.label + '</span></div>').join('') + '</div>';
    avEl.innerHTML = '<div class="fallback-legend">' + Object.keys(c).map((k) =>
      '<div><i style="background:' + colors[k] + '"></i>' + k + ': <b>' + c[k] + '</b></div>').join('') + '</div>';
  }
  function renderAdminStudents() {
    const q = ui.adminSearch.toLowerCase();
    const list = db.students.filter((s) => !q || [s.name, s.rollNo, s.department, s.email].join(' ').toLowerCase().includes(q));
    $('admin-students').innerHTML = adminHead('Students', 'View registered students, booking history and block/unblock accounts.',
      '<button type="button" class="btn btn-primary btn-sm" data-act="goto-login">Student Login Page</button>') +
      '<div class="panel-card"><div class="toolbar"><input type="search" id="adminStudentSearch" placeholder="Search name, roll no, department..." value="' + esc(ui.adminSearch) + '" /></div>' +
      table(['Name', 'Roll No', 'Department', 'Email', 'Mobile', 'Bookings', 'Status', 'Actions'], list.map((s) => {
        const cnt = db.bookings.filter((b) => b.studentId === s.id).length;
        return [esc(s.name), '<b>' + esc(s.rollNo) + '</b>', esc(s.department), esc(s.email), esc(s.mobile), cnt,
          chip(s.blocked ? 'Blocked' : 'Active'),
          '<div class="actions"><button class="btn btn-outline btn-xs" data-act="student-detail" data-id="' + esc(s.id) + '">Details</button>' +
          '<button class="btn ' + (s.blocked ? 'btn-success' : 'btn-danger') + ' btn-xs" data-act="toggle-block" data-id="' + esc(s.id) + '">' +
          (s.blocked ? 'Unblock' : 'Block') + '</button></div>'];
      })) + '</div>';
  }
  function openStudentDetail(id) {
    const s = db.students.find((x) => x.id === id);
    if (!s) return;
    const mine = db.bookings.filter((b) => b.studentId === id);
    const paid = db.payments.filter((p) => p.studentId === id && p.status === 'Success').reduce((n, p) => n + p.amount, 0);
    openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
      '<div class="eyebrow">STUDENT PROFILE</div><h3 class="sheet-title">' + esc(s.name) + '</h3>' +
      '<div class="book-summary"><div><small>Roll Number</small><b>' + esc(s.rollNo) + '</b></div><div><small>Department</small><b>' + esc(s.department) + '</b></div>' +
      '<div><small>Email</small><b>' + esc(s.email) + '</b></div><div><small>Mobile</small><b>' + esc(s.mobile) + '</b></div>' +
      '<div><small>Total Bookings</small><b>' + mine.length + '</b></div><div><small>Total Paid</small><b>' + rupee(paid) + '</b></div></div>' +
      '<h4 style="font-size:13px;margin:0 0 8px">Booking History</h4>' +
      (mine.length ? mine.map((b) => '<div class="notif-item"><b>' + esc(b.id) + ' · Locker #' + esc(b.lockerNumber) + '</b>' +
        '<small>' + esc(b.status) + ' · ' + esc(fmtTime(b.startAt)) + ' · ' + rupee(b.totalFee) + '</small></div>').join('')
        : '<div class="empty-state">No bookings yet</div>'));
  }
  function renderAdminLockers() {
    const q = ui.adminSearch.toLowerCase(), f = ui.adminFilters;
    const list = db.lockers.filter((l) =>
      (!q || [l.number, l.zoneName, l.size, l.status].join(' ').toLowerCase().includes(q)) &&
      (f.lockerZone === 'All' || l.zoneName === f.lockerZone) &&
      (f.lockerStatus === 'All' || l.status === f.lockerStatus));
    $('admin-lockers').innerHTML = adminHead('Manage Lockers', 'Add, edit or mark lockers under maintenance. Lockers with active bookings cannot be deleted.',
      '<button type="button" class="btn btn-primary btn-sm" data-act="add-locker">+ Add Locker</button>') +
      '<div class="panel-card"><div class="toolbar"><input type="search" id="adminLockerSearch" placeholder="Search locker number, zone, status..." value="' + esc(ui.adminSearch) + '" />' +
      '<select id="adminLockerZoneFilter"><option value="All">All Zones</option>' + db.zones.map((z) => '<option' + (f.lockerZone === z.name ? ' selected' : '') + '>' + esc(z.name) + '</option>').join('') + '</select>' +
      '<select id="adminLockerStatusFilter"><option value="All">All Status</option>' + ['Available', 'Occupied', 'Reserved', 'Maintenance'].map((s) => '<option' + (f.lockerStatus === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></div>' +
      table(['#', 'Zone', 'Size', 'Rate/hr', 'Status', 'Actions'], list.map((l) => {
        const used = db.bookings.some((b) => b.lockerId === l.id && (b.status === 'Active' || b.status === 'Upcoming'));
        return ['<b>' + esc(l.number) + '</b>', esc(l.zoneName), esc(l.size), rupee(l.rate), chip(l.status),
          '<div class="actions"><button class="btn btn-outline btn-xs" data-act="edit-locker" data-id="' + esc(l.id) + '">Edit</button>' +
          '<button class="btn btn-subtle btn-xs" data-act="toggle-maintenance" data-id="' + esc(l.id) + '">' +
          (l.status === 'Maintenance' ? 'Restore' : 'Maintenance') + '</button>' +
          '<button class="btn btn-danger btn-xs" data-act="delete-locker" data-id="' + esc(l.id) + '"' + (used ? ' disabled title="Active booking"' : '') + '>Delete</button></div>'];
      })) + '</div>';
  }
  function lockerFormModal(locker) {
    const isEdit = !!locker;
    openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
      '<div class="eyebrow">LOCKER MANAGEMENT</div><h3 class="sheet-title">' + (isEdit ? 'Edit Locker #' + esc(locker.number) : 'Add New Locker') + '</h3>' +
      '<label class="field"><span>Campus Zone</span><select id="lkZone">' + db.zones.map((z) =>
        '<option' + (locker && locker.zoneId === z.id ? ' selected' : '') + ' value="' + esc(z.id) + '">' + esc(z.name) + '</option>').join('') + '</select></label>' +
      '<label class="field"><span>Locker Number</span><input type="text" id="lkNumber" value="' + esc(locker ? locker.number : '') + '" placeholder="e.g. 51" /></label>' +
      '<label class="field"><span>Size</span><select id="lkSize">' + ['Small', 'Medium', 'Large'].map((s) =>
        '<option' + (locker && locker.size === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></label>' +
      '<label class="field"><span>Hourly Price (₹)</span><input type="number" id="lkRate" min="1" value="' + (locker ? locker.rate : db.settings.prices.Small) + '" /></label>' +
      '<label class="field"><span>Status</span><select id="lkStatus">' + ['Available', 'Occupied', 'Reserved', 'Maintenance'].map((s) =>
        '<option' + (locker && locker.status === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></label>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="save-locker" data-id="' + esc(locker ? locker.id : '') + '" style="margin-top:14px">' +
      (isEdit ? 'Save Changes' : 'Add Locker') + '</button>');
  }
  function saveLocker(id) {
    const zone = getZone($('lkZone').value);
    const number = $('lkNumber').value.trim();
    const size = $('lkSize').value;
    const rate = Number($('lkRate').value);
    const status = $('lkStatus').value;
    if (!zone || !number || !(rate > 0)) { toast('Enter a valid zone, number and price.', true); return; }
    const exists = db.lockers.some((l) => l.number === number && l.id !== id);
    if (exists) { toast('Locker number already exists.', true); return; }
    const locker = id ? getLocker(id) : null;
    if (locker) {
      Object.assign(locker, { number, zoneId: zone.id, zoneName: zone.name, size, rate, status });
      notify('admin', 'Locker #' + number + ' updated.', 'maintenance');
    } else {
      db.lockers.push({ id: uid('L'), number, zoneId: zone.id, zoneName: zone.name, size, rate, status });
      notify('admin', 'Locker #' + number + ' added to ' + zone.name + '.', 'maintenance');
    }
    saveDB(); updateBellBadges(); closeModal(); renderAdminScreen();
    toast(locker ? 'Locker updated' : 'Locker added');
  }
  function renderAdminZones() {
    $('admin-zones').innerHTML = adminHead('Campus Zones', 'Add or edit campus locations and view lockers per zone.',
      '<button type="button" class="btn btn-primary btn-sm" data-act="add-zone">+ Add Zone</button>') +
      '<div class="report-grid">' + db.zones.map((z) => {
        const list = db.lockers.filter((l) => l.zoneId === z.id);
        const free = list.filter((l) => l.status === 'Available').length;
        return '<div class="panel-card"><div class="zone-top"><div class="zone-icon">' + (ZONE_ICONS[z.icon] || '') + '</div>' +
          '<div><div class="zone-name">' + esc(z.name) + '</div><div class="zone-sub">' + esc(z.tag) + '</div></div></div>' +
          '<div class="book-summary" style="margin:12px 0 0"><div><small>Total Lockers</small><b>' + list.length + '</b></div><div><small>Available</small><b>' + free + '</b></div></div>' +
          '<div class="btn-row"><button class="btn btn-outline btn-xs" data-act="edit-zone" data-id="' + esc(z.id) + '">Edit</button>' +
          '<button class="btn btn-danger btn-xs" data-act="delete-zone" data-id="' + esc(z.id) + '"' + (list.length ? ' disabled title="Remove lockers first"' : '') + '>Remove</button></div></div>';
      }).join('') + '</div>';
  }
  function zoneFormModal(zone) {
    openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
      '<div class="eyebrow">CAMPUS ZONES</div><h3 class="sheet-title">' + (zone ? 'Edit Zone' : 'Add Campus Zone') + '</h3>' +
      '<label class="field"><span>Zone Name</span><input type="text" id="znName" value="' + esc(zone ? zone.name : '') + '" placeholder="e.g. Library" /></label>' +
      '<label class="field"><span>Short Description</span><input type="text" id="znTag" value="' + esc(zone ? zone.tag : '') + '" placeholder="e.g. Study bag storage" /></label>' +
      '<label class="field"><span>Icon</span><select id="znIcon">' + Object.keys(ZONE_ICONS).map((k) =>
        '<option' + (zone && zone.icon === k ? ' selected' : '') + '>' + k + '</option>').join('') + '</select></label>' +
      '<button type="button" class="btn btn-primary btn-block" data-act="save-zone" data-id="' + esc(zone ? zone.id : '') + '" style="margin-top:14px">Save Zone</button>');
  }

  /* ---------- 6B. Admin Bookings, Payments, Complaints, Reports, Settings ---------- */
  function renderAdminBookings() {
    const q = ui.adminSearch.toLowerCase(), f = ui.adminFilters;
    const list = db.bookings.filter((b) =>
      (!q || [b.id, studentName(b.studentId), b.lockerNumber, b.zoneName, b.status].join(' ').toLowerCase().includes(q)) &&
      (f.bookingStatus === 'All' || b.status === f.bookingStatus));
    const overdue = db.bookings.filter((b) => b.status === 'Active' && new Date(b.endAt).getTime() < Date.now());
    $('admin-bookings').innerHTML = adminHead('Bookings', 'All student bookings, active and overdue rentals.',
      '<span class="chip-small pending">' + overdue.length + ' Overdue</span>') +
      (overdue.length ? '<div class="panel-card"><h3>Overdue Bookings</h3>' +
        table(['Booking ID', 'Student', 'Locker', 'End Time'], overdue.map((b) =>
          [esc(b.id), esc(studentName(b.studentId)), '#' + esc(b.lockerNumber), esc(fmtTime(b.endAt))])) + '</div>' : '') +
      '<div class="panel-card"><div class="toolbar"><input type="search" id="adminBookingSearch" placeholder="Search booking ID, student, locker..." value="' + esc(ui.adminSearch) + '" />' +
      '<select id="adminBookingStatus"><option value="All">All Status</option>' + ['Active', 'Upcoming', 'Completed', 'Cancelled'].map((s) => '<option' + (f.bookingStatus === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></div>' +
      table(['Booking ID', 'Student', 'Locker / Zone', 'Start', 'End', 'Status', 'Payment', 'Amount', 'Actions'], list.map((b) =>
        [esc(b.id), esc(studentName(b.studentId)), '#' + esc(b.lockerNumber) + ' ' + esc(b.zoneName),
         esc(fmtTime(b.startAt)), esc(fmtTime(b.endAt)), chip(b.status), chip(b.paymentStatus), rupee(b.totalFee),
         '<div class="actions"><button class="btn btn-outline btn-xs" data-act="booking-detail" data-id="' + esc(b.id) + '">View</button>' +
         ((b.status === 'Active' || b.status === 'Upcoming') ? '<button class="btn btn-danger btn-xs" data-act="admin-cancel-booking" data-id="' + esc(b.id) + '">Cancel</button>' : '') + '</div>'])) + '</div>';
  }
  function renderAdminPayments() {
    const q = ui.adminSearch.toLowerCase(), f = ui.adminFilters;
    const list = db.payments.filter((p) =>
      (!q || [p.id, p.bookingId, studentName(p.studentId), p.method, p.status].join(' ').toLowerCase().includes(q)) &&
      (f.paymentStatus === 'All' || p.status === f.paymentStatus))
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const today = new Date().toDateString();
    const daily = db.payments.filter((p) => p.status === 'Success' && new Date(p.createdAt).toDateString() === today).reduce((s, p) => s + p.amount, 0);
    const month = new Date().getFullYear() + '-' + String(new Date().getMonth() + 1).padStart(2, '0');
    const monthly = db.payments.filter((p) => p.status === 'Success' && new Date(p.createdAt).getFullYear() + '-' + String(new Date(p.createdAt).getMonth() + 1).padStart(2, '0') === month).reduce((s, p) => s + p.amount, 0);
    const pending = db.payments.filter((p) => p.status === 'Pending').length;
    $('admin-payments').innerHTML = adminHead('Payments', 'Simulated transactions, daily and monthly revenue.',
      '<button type="button" class="btn btn-outline btn-sm" data-act="csv-payments">Export CSV</button>') +
      '<div class="admin-grid">' + metric('Daily Revenue', rupee(daily), 'good') + metric('Monthly Revenue', rupee(monthly), 'good') +
      metric('Total Revenue', rupee(totalPaid()), 'accent') + metric('Pending Payments', pending, 'warn') + '</div>' +
      '<div class="panel-card"><div class="toolbar"><input type="search" id="adminPaymentSearch" placeholder="Search transaction, student, method..." value="' + esc(ui.adminSearch) + '" />' +
      '<select id="adminPaymentStatus"><option value="All">All Status</option>' + ['Success', 'Pending', 'Failed', 'Refunded'].map((s) => '<option' + (f.paymentStatus === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></div>' +
      table(['Transaction ID', 'Student', 'Booking', 'Method', 'Amount', 'Status', 'Date', 'Actions'], list.map((p) =>
        [esc(p.id), esc(studentName(p.studentId)), esc(p.bookingId), esc(p.method), rupee(p.amount), chip(p.status), esc(fmtTime(p.createdAt)),
         '<div class="actions"><button class="btn btn-outline btn-xs" data-act="payment-detail" data-id="' + esc(p.id) + '">Details</button>' +
         (p.status === 'Pending' ? '<button class="btn btn-success btn-xs" data-act="mark-paid" data-id="' + esc(p.id) + '">Mark Paid</button>' : '') + '</div>'])) + '</div>';
  }
  function renderAdminComplaints() {
    const q = ui.adminSearch.toLowerCase(), f = ui.adminFilters;
    const list = db.complaints.filter((c) =>
      (!q || [c.id, studentName(c.studentId), c.lockerNumber, c.type, c.status].join(' ').toLowerCase().includes(q)) &&
      (f.complaintStatus === 'All' || c.status === f.complaintStatus));
    $('admin-complaints').innerHTML = adminHead('Complaints', 'View, reply and update student complaints.',
      '<button type="button" class="btn btn-outline btn-sm" data-act="csv-complaints">Export CSV</button>') +
      '<div class="panel-card"><div class="toolbar"><input type="search" id="adminComplaintSearch" placeholder="Search complaints..." value="' + esc(ui.adminSearch) + '" />' +
      '<select id="adminComplaintStatus"><option value="All">All Status</option>' + ['Pending', 'In Progress', 'Resolved'].map((s) => '<option' + (f.complaintStatus === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></div>' +
      table(['ID', 'Student', 'Locker', 'Type', 'Description', 'Status', 'Admin Reply', 'Actions'], list.map((c) =>
        [esc(c.id), esc(studentName(c.studentId)), '#' + esc(c.lockerNumber), esc(c.type), esc(c.description),
         chip(c.status), esc(c.reply || '—'),
         '<div class="actions"><button class="btn btn-primary btn-xs" data-act="reply-complaint" data-id="' + esc(c.id) + '">Reply / Status</button>' +
         '<button class="btn btn-subtle btn-xs" data-act="maintain-from-complaint" data-id="' + esc(c.id) + '">Maintain Locker</button></div>'])) + '</div>';
  }
  function renderAdminReports() {
    const avg = db.feedback.length ? (db.feedback.reduce((s, f) => s + f.rating, 0) / db.feedback.length).toFixed(1) : '—';
    const reports = [
      ['students', 'Student Report', 'All registered students and contact details'],
      ['bookings', 'Booking Report', 'All bookings with dates, PINs and amounts'],
      ['payments', 'Payment Report', 'Transaction history and revenue'],
      ['availability', 'Locker Availability Report', 'Status and size of all lockers'],
      ['complaints', 'Complaint Report', 'Complaints, replies and status'],
      ['access', 'Locker Access History', 'Unlock, lock and failed PIN attempts']
    ];
    $('admin-reports').innerHTML = adminHead('Reports & Feedback', 'Download CSV reports or print a summary for your viva.') +
      '<div class="panel-card"><h3>Download CSV Reports</h3><div class="report-grid">' + reports.map(([key, title, sub]) =>
        '<button type="button" class="report-btn" data-act="csv-report" data-id="' + key + '"><strong>' + esc(title) + '</strong><span>' + esc(sub) + '</span></button>').join('') +
      '</div><div class="btn-row"><button type="button" class="btn btn-outline btn-sm" data-act="print-report">Print Report</button></div></div>' +
      '<div class="panel-card"><h3>Student Feedback <span class="stars-admin" style="font-size:12px">★ Average ' + avg + ' / 5</span></h3>' +
      (db.feedback.length ? table(['Student', 'Locker', 'Rating', 'Comment', 'Date'], db.feedback.map((f) =>
        [esc(studentName(f.studentId)), '#' + esc(f.lockerNumber), '★'.repeat(f.rating), esc(f.comment || '—'), esc(fmtTime(f.createdAt))]))
        : '<div class="empty-state">No feedback submitted yet</div>') + '</div>';
  }
  function exportReport(key) {
    const map = {
      students: ['Student Report', ['ID', 'Name', 'Roll No', 'Department', 'Email', 'Mobile', 'Status'],
        db.students.map((s) => [s.id, s.name, s.rollNo, s.department, s.email, s.mobile, s.blocked ? 'Blocked' : 'Active'])],
      bookings: ['Booking Report', ['Booking ID', 'Student', 'Locker', 'Zone', 'Type', 'Status', 'Start', 'End', 'PIN', 'Amount', 'Payment'],
        db.bookings.map((b) => [b.id, studentName(b.studentId), b.lockerNumber, b.zoneName, b.type, b.status, b.startAt, b.endAt, b.accessPin, b.totalFee, b.paymentStatus])],
      payments: ['Payment Report', ['Transaction ID', 'Booking ID', 'Student', 'Method', 'Amount', 'Status', 'Date'],
        db.payments.map((p) => [p.id, p.bookingId, studentName(p.studentId), p.method, p.amount, p.status, p.createdAt])],
      availability: ['Locker Availability Report', ['Locker', 'Zone', 'Size', 'Rate/hr', 'Status'],
        db.lockers.map((l) => [l.number, l.zoneName, l.size, l.rate, l.status])],
      complaints: ['Complaint Report', ['ID', 'Student', 'Locker', 'Type', 'Description', 'Status', 'Reply', 'Date'],
        db.complaints.map((c) => [c.id, studentName(c.studentId), c.lockerNumber, c.type, c.description, c.status, c.reply, c.createdAt])],
      access: ['Locker Access History', ['ID', 'Booking', 'Student', 'Locker', 'Action', 'Time'],
        db.accessLog.map((a) => [a.id, a.bookingId, studentName(a.studentId), a.lockerNumber, a.action, a.createdAt])]
    };
    const [name, headers, rows] = map[key];
    if (!name) return;
    downloadCSV('lockerbox_' + key + '.csv', [headers, ...rows]);
  }
  function renderAdminSettings() {
    const s = db.settings;
    $('admin-settings').innerHTML = adminHead('Settings', 'Configure locker pricing, limits, notifications and demo data.') +
      '<div class="panel-card"><h3>Locker Prices &amp; Limits</h3>' +
      '<div class="toolbar"><label class="field" style="flex:0 1 130px"><span>Small (₹/hr)</span><input type="number" id="setSmall" min="1" value="' + s.prices.Small + '" /></label>' +
      '<label class="field" style="flex:0 1 130px"><span>Medium (₹/hr)</span><input type="number" id="setMedium" min="1" value="' + s.prices.Medium + '" /></label>' +
      '<label class="field" style="flex:0 1 130px"><span>Large (₹/hr)</span><input type="number" id="setLarge" min="1" value="' + s.prices.Large + '" /></label>' +
      '<label class="field" style="flex:0 1 130px"><span>Max Hours</span><input type="number" id="setMaxHours" min="1" max="48" value="' + s.maxDuration + '" /></label>' +
      '<label class="field" style="flex:0 1 130px"><span>Booking Limit</span><input type="number" id="setMaxBookings" min="1" max="10" value="' + s.maxBookings + '" /></label></div>' +
      '<div class="btn-row"><button type="button" class="btn btn-primary btn-sm" data-act="save-settings">Save Settings</button>' +
      '<button type="button" class="btn btn-outline btn-sm" data-act="toggle-theme">' + (document.documentElement.getAttribute('data-theme') === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode') + '</button></div>' +
      '<label class="checkbox-row" style="margin-top:14px"><input type="checkbox" id="setNotifs"' + (s.notifications ? ' checked' : '') + ' /> Enable rental ending / expiry notifications</label></div>' +
      '<div class="panel-card"><h3>Demo Data</h3><p class="sheet-sub">Restores 10 students, 5 zones, 50 lockers, sample bookings, payments, complaints and feedback. Only an admin can reset demo data.</p>' +
      '<button type="button" class="btn btn-danger btn-sm" data-act="reset-demo">Reset Demo Data</button></div>';
  }
  async function saveAdminSettings() {
    const s = db.settings;
    s.prices.Small = Math.max(1, Number($('setSmall').value) || 10);
    s.prices.Medium = Math.max(1, Number($('setMedium').value) || 20);
    s.prices.Large = Math.max(1, Number($('setLarge').value) || 30);
    s.maxDuration = Math.min(48, Math.max(1, Number($('setMaxHours').value) || 24));
    s.maxBookings = Math.min(10, Math.max(1, Number($('setMaxBookings').value) || 2));
    s.notifications = $('setNotifs').checked;
    db.lockers.forEach((l) => { l.rate = s.prices[l.size]; });
    saveDB(); renderAdminScreen(); toast('Settings saved and locker prices updated');
  }

  /* -------------------- 7. EVENTS & STARTUP -------------------- */
  function handleAction(act, el) {
    const id = el.dataset.id || '';
    switch (act) {
      /* Auth & common */
      case 'close-modal': closeModal(); break;
      case 'mark-all-read': markAllRead(); break;
      case 'logout-confirm': logoutConfirm(); break;
      case 'toggle-theme': toggleTheme(); break;
      case 'close-sidebar': closeDrawer(); break;
      case 'goto-login': setAdminScreen('dashboard'); toast('Use Logout to open the login screen'); break;
      /* Student navigation */
      case 'go-lockers': ui.lockerQuery = ''; $('lockerNumberSearch').value = ''; setStudentScreen('zones'); break;
      case 'back-zones': $('wallLockerSearch').value = ''; setStudentScreen('zones'); break;
      case 'open-wall': ui.wallZoneId = id; ui.sizeFilter = 'All'; ui.availFilter = 'All'; ui.lockerQuery = ''; $('lockerNumberSearch').value = ''; setStudentScreen('wall'); break;
      case 'select-locker': {
        const l = getLocker(id);
        if (!l) break;
        if (l.status === 'Available') openBookingModal(l);
        else toast('Locker #' + l.number + ' is ' + l.status.toLowerCase() + '.', true);
        break;
      }
      case 'book-locker': { const l = getLocker(id); if (l) openBookingModal(l); break; }
      /* Bookings */
      case 'pay-now': openPaymentModal(id); break;
      case 'download-receipt': downloadReceipt(db.payments.find((p) => p.id === id) || {}); break;
      case 'confirm-cash': {
        const p = db.payments.find((x) => x.id === id), b = p && getBooking(p.bookingId);
        if (!p) break;
        p.status = 'Success'; if (b) b.paymentStatus = 'Success';
        notify('admin', 'Cash payment confirmed: ' + p.id + ' (' + rupee(p.amount) + ').', 'payment');
        saveDB(); updateBellBadges(); renderStudentScreen(); toast('Cash payment confirmed');
        break;
      }
      case 'toggle-pin': shownPins[id] = !shownPins[id]; renderStudentScreen(); break;
      case 'unlock-locker': openPinModal(id); break;
      case 'lock-locker': lockLocker(id); break;
      case 'toggle-pin-input': {
        const inp = $('unlockPinInput');
        if (inp) { const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; el.textContent = show ? 'Hide' : 'Show'; }
        break;
      }
      case 'verify-pin': verifyPin(id); break;
      case 'forgot-pin': openForgotPinModal(id); break;
      case 'verify-recover': verifyPinRecovery(id); break;
      case 'show-qr': { const b = getBooking(id); if (b) showQRModal(b); break; }
      case 'extend-booking': openExtendModal(id); break;
      case 'extend-pay': {
        const b = getBooking(id), extra = Number($('extendHours').value);
        closeModal(); openPaymentModal(id, extra * b.rate, 'Extend Time');
        break;
      }
      case 'end-rental': endRental(id); break;
      case 'cancel-booking': cancelBooking(id); break;
      case 'report-problem': openReportModal(id); break;
      case 'submit-complaint': submitComplaint(); break;
      case 'pick-star': {
        ui.selectedRating = Number(el.dataset.rating);
        document.querySelectorAll('#starPicker .star-btn').forEach((s) => s.classList.toggle('on', Number(s.dataset.rating) <= ui.selectedRating));
        break;
      }
      case 'give-feedback': openFeedbackModal(id); break;
      case 'submit-feedback': submitFeedback(id); break;
      case 'booking-detail': {
        const b = getBooking(id); if (!b) break;
        openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
          '<div class="eyebrow">BOOKING DETAILS</div><h3 class="sheet-title">' + esc(b.id) + '</h3>' +
          '<div class="book-summary"><div><small>Student</small><b>' + esc(studentName(b.studentId)) + '</b></div>' +
          '<div><small>Locker</small><b>#' + esc(b.lockerNumber) + ' · ' + esc(b.zoneName) + '</b></div>' +
          '<div><small>Start</small><b>' + esc(fmtTime(b.startAt)) + '</b></div><div><small>End</small><b>' + esc(fmtTime(b.endAt)) + '</b></div>' +
          '<div><small>Status</small><b>' + esc(b.status) + '</b></div><div><small>Payment</small><b>' + esc(b.paymentStatus) + ' · ' + rupee(b.totalFee) + '</b></div></div>');
        break;
      }
      /* Student profile */
      case 'edit-profile': openEditProfileModal(); break;
      case 'save-profile': saveProfile(); break;
      case 'change-password': openChangePasswordModal(); break;
      case 'save-password': saveNewPassword(); break;
      case 'my-complaints': openMyComplaintsModal(); break;
      case 'help-support': openInfoModal('help'); break;
      case 'about-project': openInfoModal('about'); break;
      /* Admin actions */
      case 'student-detail': openStudentDetail(id); break;
      case 'toggle-block': {
        const s = db.students.find((x) => x.id === id); if (!s) break;
        s.blocked = !s.blocked; saveDB(); renderAdminScreen();
        toast(s.blocked ? 'Student blocked' : 'Student unblocked');
        break;
      }
      case 'add-locker': lockerFormModal(null); break;
      case 'edit-locker': lockerFormModal(getLocker(id)); break;
      case 'save-locker': saveLocker(id); break;
      case 'toggle-maintenance': {
        const l = getLocker(id); if (!l) break;
        if (l.status !== 'Maintenance' && db.bookings.some((b) => b.lockerId === id && (b.status === 'Active' || b.status === 'Upcoming'))) {
          toast('Cannot mark a locker with an active booking under maintenance.', true); break;
        }
        l.status = l.status === 'Maintenance' ? 'Available' : 'Maintenance';
        if (l.status === 'Maintenance') notify('admin', 'Locker #' + l.number + ' marked under maintenance.', 'maintenance');
        saveDB(); updateBellBadges(); renderAdminScreen();
        toast('Locker #' + l.number + ' is now ' + l.status);
        break;
      }
      case 'delete-locker': {
        const l = getLocker(id); if (!l) break;
        if (db.bookings.some((b) => b.lockerId === id && (b.status === 'Active' || b.status === 'Upcoming'))) {
          toast('Cannot delete a locker with an active or upcoming booking.', true); break;
        }
        confirmPopup('Delete Locker #' + l.number + '?', 'This removes the locker permanently from the demo database.', () => {
          db.lockers = db.lockers.filter((x) => x.id !== id);
          saveDB(); renderAdminScreen(); toast('Locker deleted');
        }, 'Delete');
        break;
      }
      case 'add-zone': zoneFormModal(null); break;
      case 'edit-zone': zoneFormModal(getZone(id)); break;
      case 'save-zone': {
        const name = $('znName').value.trim(), tag = $('znTag').value.trim(), icon = $('znIcon').value;
        if (!name) { toast('Enter a zone name.', true); return; }
        const z = id ? getZone(id) : null;
        if (z) { z.name = name; z.tag = tag; z.icon = icon; db.lockers.forEach((l) => { if (l.zoneId === z.id) l.zoneName = name; }); }
        else db.zones.push({ id: uid('Z'), name, tag, icon });
        saveDB(); closeModal(); renderAdminScreen(); toast(z ? 'Zone updated' : 'Zone added');
        break;
      }
      case 'delete-zone': {
        const z = getZone(id); if (!z) break;
        if (db.lockers.some((l) => l.zoneId === id)) { toast('Remove all lockers in this zone first.', true); break; }
        confirmPopup('Remove Zone?', 'Delete ' + z.name + ' from campus zones?', () => {
          db.zones = db.zones.filter((x) => x.id !== id); saveDB(); renderAdminScreen(); toast('Zone removed');
        }, 'Remove');
        break;
      }
      case 'admin-cancel-booking': {
        const b = getBooking(id); if (!b) break;
        confirmPopup('Cancel Booking?', 'Cancel ' + b.id + ' and free Locker #' + b.lockerNumber + '?', () => {
          b.status = 'Cancelled'; const l = getLocker(b.lockerId); if (l) l.status = 'Available';
          if (b.paymentStatus === 'Success') {
            db.payments.push({ id: uid('TXN'), bookingId: b.id, studentId: b.studentId, amount: b.totalFee,
              method: 'Simulated Refund', status: 'Refunded', createdAt: nowIso() });
          }
          notify('student:' + b.studentId, 'Admin cancelled booking ' + b.id + '.', 'cancel');
          saveDB(); updateBellBadges(); renderAdminScreen(); toast('Booking cancelled');
        }, 'Cancel');
        break;
      }
      case 'payment-detail': {
        const p = db.payments.find((x) => x.id === id); if (!p) break;
        openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
          '<div class="eyebrow">TRANSACTION DETAILS</div><h3 class="sheet-title">' + esc(p.id) + '</h3>' +
          '<div class="book-summary"><div><small>Student</small><b>' + esc(studentName(p.studentId)) + '</b></div>' +
          '<div><small>Booking</small><b>' + esc(p.bookingId) + '</b></div><div><small>Method</small><b>' + esc(p.method) + '</b></div>' +
          '<div><small>Amount</small><b>' + rupee(p.amount) + '</b></div><div><small>Status</small><b>' + esc(p.status) + '</b></div>' +
          '<div><small>Date</small><b>' + esc(fmtTime(p.createdAt)) + '</b></div></div>' +
          '<button type="button" class="btn btn-outline btn-block" data-act="download-receipt" data-id="' + esc(p.id) + '">Download PDF Receipt</button>');
        break;
      }
      case 'mark-paid': {
        const p = db.payments.find((x) => x.id === id); if (!p) break;
        p.status = 'Success'; const b = getBooking(p.bookingId); if (b) b.paymentStatus = 'Success';
        notify('student:' + p.studentId, 'Your cash payment ' + p.id + ' was confirmed by admin.', 'payment');
        saveDB(); updateBellBadges(); renderAdminScreen(); toast('Payment marked successful');
        break;
      }
      case 'reply-complaint': {
        const c = db.complaints.find((x) => x.id === id); if (!c) break;
        openModal('<button type="button" class="modal-close" data-act="close-modal">×</button>' +
          '<div class="eyebrow">COMPLAINT ' + esc(c.id) + '</div><h3 class="sheet-title">' + esc(c.type) + '</h3>' +
          '<p class="sheet-sub">' + esc(studentName(c.studentId)) + ' · Locker #' + esc(c.lockerNumber) + '<br>' + esc(c.description) + '</p>' +
          '<label class="field"><span>Status</span><select id="cmpStatus">' + ['Pending', 'In Progress', 'Resolved'].map((s) =>
            '<option' + (c.status === s ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></label>' +
          '<label class="field" style="margin-top:10px"><span>Reply to Student</span><textarea id="cmpReply">' + esc(c.reply) + '</textarea></label>' +
          '<button type="button" class="btn btn-primary btn-block" data-act="save-complaint" data-id="' + esc(c.id) + '" style="margin-top:12px">Save Reply</button>');
        break;
      }
      case 'save-complaint': {
        const c = db.complaints.find((x) => x.id === id); if (!c) break;
        c.status = $('cmpStatus').value; c.reply = $('cmpReply').value.trim();
        if (c.status === 'Resolved') notify('student:' + c.studentId, 'Your complaint ' + c.id + ' was resolved: ' + c.reply, 'complaint');
        saveDB(); updateBellBadges(); closeModal(); renderAdminScreen(); toast('Complaint updated');
        break;
      }
      case 'maintain-from-complaint': {
        const c = db.complaints.find((x) => x.id === id); if (!c) break;
        const l = db.lockers.find((x) => x.number === c.lockerNumber);
        if (!l) { toast('Locker not found.', true); break; }
        if (db.bookings.some((b) => b.lockerId === l.id && (b.status === 'Active' || b.status === 'Upcoming'))) {
          toast('Locker has an active booking; end or cancel it first.', true); break;
        }
        l.status = 'Maintenance';
        notify('student:' + c.studentId, 'Locker #' + l.number + ' marked under maintenance following complaint ' + c.id + '.', 'maintenance');
        saveDB(); updateBellBadges(); renderAdminScreen(); toast('Locker #' + l.number + ' under maintenance');
        break;
      }
      case 'csv-report': exportReport(id); break;
      case 'csv-payments': exportReport('payments'); break;
      case 'csv-complaints': exportReport('complaints'); break;
      case 'print-report': window.print(); break;
      case 'save-settings': saveAdminSettings(); break;
      case 'reset-demo': confirmPopup('Reset Demo Data?', 'All current bookings, students, payments and complaints will be replaced with sample demo data. This is admin-only.', async () => {
        await seedDB();
        applyTheme(db.settings.theme);
        session = null; saveSession();
        showShell(); setStudentScreen('auth');
        toast('Demo data reset');
      }, 'Reset Everything');
    }
  }
  function bindEvents() {
    $('authRoleTabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-role]'); if (!b) return;
      ui.authRole = b.dataset.role; renderAuth();
    });
    $('authModeTabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-mode]'); if (!b) return;
      ui.authMode = b.dataset.mode; renderAuth();
    });
    $('loginSubmitBtn').addEventListener('click', doLogin);
    ['loginRoll', 'loginPass'].forEach((id) => $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') doLogin(); }));
    $('quickDemoBtn').addEventListener('click', quickDemoLogin);
    $('registerSubmitBtn').addEventListener('click', doRegister);
    $('sendOtpBtn').addEventListener('click', sendForgotOtp);
    $('resetPassBtn').addEventListener('click', resetWithOtp);

    $('themeBtn').addEventListener('click', toggleTheme);
    $('bellBtn').addEventListener('click', openNotifications);
    const toggleDrawer = () => {
      const open = !$('adminDrawer').classList.contains('open');
      $('adminDrawer').classList.toggle('open', open);
      $('drawerBackdrop').classList.toggle('hidden', !open);
    };
    $('menuToggleBtn').addEventListener('click', toggleDrawer);
    $('drawerBackdrop').addEventListener('click', closeDrawer);
    $('bottomNav').addEventListener('click', (e) => {
      const b = e.target.closest('.nav-item'); if (b) setStudentScreen(b.dataset.screen);
    });
    $('adminSideNav').addEventListener('click', (e) => {
      const b = e.target.closest('[data-admin]'); if (b) setAdminScreen(b.dataset.admin);
    });
    $('sizeChips').addEventListener('click', (e) => {
      const b = e.target.closest('[data-size]'); if (b) { ui.sizeFilter = b.dataset.size; renderWall(); }
    });
    $('availChips').addEventListener('click', (e) => {
      const b = e.target.closest('[data-avail]'); if (b) { ui.availFilter = b.dataset.avail; renderWall(); }
    });
    $('bookingTabs').addEventListener('click', (e) => {
      const b = e.target.closest('[data-tab]'); if (b) { ui.bookingTab = b.dataset.tab; renderBookings(); }
    });
    $('wallLockerSearch').addEventListener('input', () => { if (ui.studentScreen === 'zones') renderZones(); });
    $('lockerNumberSearch').addEventListener('input', (e) => { ui.lockerQuery = e.target.value; renderWall(); });
    $('modalBackdrop').addEventListener('click', (e) => {
      if (e.target === $('modalBackdrop')) closeModal();
    });

    // Live admin search (keeps focus and caret position)
    ['adminStudentSearch', 'adminLockerSearch', 'adminBookingSearch', 'adminPaymentSearch', 'adminComplaintSearch'].forEach((id) => {
      document.addEventListener('input', (e) => {
        if (e.target.id !== id) return;
        const pos = e.target.selectionStart;
        ui.adminSearch = e.target.value;
        renderAdminScreen();
        const next = $(id); if (next) { next.focus({ preventScroll: true }); try { next.setSelectionRange(pos, pos); } catch (err) { /* ignore */ } }
      });
    });
    // Admin dropdown filters & Enter-key PIN verification
    document.addEventListener('change', (e) => {
      const f = ui.adminFilters;
      if (e.target.id === 'adminLockerZoneFilter') { f.lockerZone = e.target.value; renderAdminScreen(); }
      else if (e.target.id === 'adminLockerStatusFilter') { f.lockerStatus = e.target.value; renderAdminScreen(); }
      else if (e.target.id === 'adminBookingStatus') { f.bookingStatus = e.target.value; renderAdminScreen(); }
      else if (e.target.id === 'adminPaymentStatus') { f.paymentStatus = e.target.value; renderAdminScreen(); }
      else if (e.target.id === 'adminComplaintStatus') { f.complaintStatus = e.target.value; renderAdminScreen(); }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (modalOpen()) closeModal();
        else if ($('adminDrawer').classList.contains('open')) closeDrawer();
      }
      if (e.key === 'Enter' && e.target.id === 'unlockPinInput') {
        const btn = document.querySelector('[data-act="verify-pin"]');
        if (btn) verifyPin(btn.dataset.id);
      }
    });
    document.addEventListener('click', (e) => {
      const pass = e.target.closest('[data-toggle-pass]');
      if (pass) {
        const inp = $(pass.dataset.togglePass);
        if (inp) { const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; pass.textContent = show ? 'Hide' : 'Show'; }
        return;
      }
      const act = e.target.closest('[data-act]');
      if (act) handleAction(act.dataset.act, act);
    });
    // Keep data consistent between browser tabs
    window.addEventListener('storage', (e) => {
      if (e.key !== DB_KEY && e.key !== SESSION_KEY) return;
      db = loadDB(); session = loadSession();
      if (!db) return;
      showShell();
      if (isAdmin()) setAdminScreen(ui.adminScreen); else setStudentScreen(ui.studentScreen);
      toast('Data updated from another tab');
    });
  }
  async function init() {
    applyTheme(localStorage.getItem(THEME_KEY) || 'light');
    db = loadDB();
    if (!db) db = await seedDB();
    session = loadSession();
    if (session && session.role === 'student' && !db.students.find((s) => s.id === session.id)) session = null;
    if (session) saveSession();
    bindEvents();
    showShell();
    if (isAdmin()) setAdminScreen('dashboard');
    else setStudentScreen(currentStudent() ? 'home' : 'auth');
    $('statusTime').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    setInterval(() => { $('statusTime').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false }); }, 30000);
    setInterval(updateLiveTimers, 1000);
    setInterval(processScheduled, 30000);
    window.addEventListener('load', () => { if (isAdmin() && ui.adminScreen === 'dashboard') drawCharts(); });
  }
  init();
})();
