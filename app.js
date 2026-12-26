/* LockerBox — Smart Campus Digital Locker (localStorage-backed prototype) */
(function () {
  'use strict';

  const DB_KEY = 'lockerbox_db_v1';
  const SIZE_RATES = { Small: 10, Medium: 20, Large: 30 };
  const ZONE_DEFS = [
    { id: 'Z1', name: 'Main Gate Parcel Hub', icon: '📦', tag: 'Quick parcel pickup' },
    { id: 'Z2', name: 'Library Bag Vault', icon: '📚', tag: 'Study-hours bag storage' },
    { id: 'Z3', name: 'Sports Complex Lockers', icon: '🏅', tag: 'Gear & kit lockers' }
  ];
  const SIZE_PATTERN = ['Small', 'Small', 'Small', 'Medium', 'Medium', 'Medium', 'Large', 'Large'];

  let db = null;
  let ui = {
    screen: 'auth',
    authTab: 'login',
    myTab: 'active',
    wallZoneId: null,
    sizeFilter: 'All'
  };

  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v == null ? '' : v)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  const rupee = (n) => '₹' + Number(n || 0);

  function saveDB() {
    try { localStorage.setItem(DB_KEY, JSON.stringify(db)); }
    catch (e) { toast('Storage unavailable — changes may not persist.', true); }
  }

  function loadDB() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.students) && Array.isArray(parsed.lockers) &&
            Array.isArray(parsed.lockerZones) && Array.isArray(parsed.rentals)) {
          return parsed;
        }
      }
    } catch (e) { /* corrupt storage: reseed */ }
    return seedDB();
  }

  function seedDB() {
    const now = Date.now();
    const minutesAgo = (m) => new Date(now - m * 60000).toISOString();
    const students = [
      { id: 'ST101', name: 'Aarav Sharma', rollNo: 'CS101', phone: '9876543210', password: '1234' }
    ];
    const lockerZones = ZONE_DEFS.map((z) => ({ ...z }));
    const lockers = [];
    let num = 1;
    ZONE_DEFS.forEach((zone, zi) => {
      SIZE_PATTERN.forEach((size, si) => {
        lockers.push({
          id: 'L' + num,
          lockerNumber: String(num),
          zoneId: zone.id,
          zoneName: zone.name,
          size: size,
          rate: SIZE_RATES[size],
          status: 'Available',
          sortOrder: zi * 8 + si
        });
        num++;
      });
    });

    // Realistic mix of occupied lockers, backed by active rental records.
    const seedActive = [
      { lockerNumber: '5',  studentId: 'ST101',  pin: '4826', minutesAgo: 38 },
      { lockerNumber: '2',  studentId: 'EXT201', pin: '1937', minutesAgo: 95 },
      { lockerNumber: '7',  studentId: 'EXT202', pin: '6042', minutesAgo: 155 },
      { lockerNumber: '10', studentId: 'EXT203', pin: '8251', minutesAgo: 70 },
      { lockerNumber: '13', studentId: 'EXT204', pin: '3179', minutesAgo: 210 },
      { lockerNumber: '16', studentId: 'EXT205', pin: '9408', minutesAgo: 125 },
      { lockerNumber: '18', studentId: 'EXT206', pin: '5620', minutesAgo: 48 },
      { lockerNumber: '21', studentId: 'EXT207', pin: '2743', minutesAgo: 180 },
      { lockerNumber: '23', studentId: 'EXT208', pin: '7194', minutesAgo: 85 }
    ];
    const rentals = seedActive.map((s, i) => {
      const locker = lockers.find((l) => l.lockerNumber === s.lockerNumber);
      locker.status = 'Occupied';
      return {
        id: 'RN' + (1001 + i),
        studentId: s.studentId,
        lockerId: locker.id,
        lockerNumber: locker.lockerNumber,
        zoneName: locker.zoneName,
        accessPin: s.pin,
        startTime: minutesAgo(s.minutesAgo),
        endTime: null,
        totalFee: null,
        status: 'Active'
      };
    });

    const oldStart = new Date(now - 26 * 3600000).toISOString();
    rentals.push({
      id: 'RN1010',
      studentId: 'ST101',
      lockerId: 'L12',
      lockerNumber: '12',
      zoneName: 'Library Bag Vault',
      accessPin: '7315',
      startTime: oldStart,
      endTime: new Date(now - 24 * 3600000).toISOString(),
      totalFee: 40,
      status: 'Completed'
    });

    db = {
      students,
      lockerZones,
      lockers,
      rentals,
      currentStudentId: null
    };
    saveDB();
    return db;
  }

  function currentStudent() {
    return db.students.find((s) => s.id === db.currentStudentId) || null;
  }
  function getZone(id) { return db.lockerZones.find((z) => z.id === id); }
  function getLocker(id) { return db.lockers.find((l) => l.id === id); }
  function studentRentals(status) {
    const sid = db.currentStudentId;
    return db.rentals.filter((r) => r.studentId === sid && r.status === status)
      .sort((a, b) => new Date(b.startTime) - new Date(a.startTime));
  }
  function rateFor(locker) {
    return SIZE_RATES[locker.size] || locker.rate || SIZE_RATES.Small;
  }
  function elapsedMinutes(iso, endIso) {
    const end = endIso ? new Date(endIso).getTime() : Date.now();
    return Math.max(0, Math.round((end - new Date(iso).getTime()) / 60000));
  }
  function calcFee(locker, startIso, endIso) {
    const hours = Math.max(1, Math.ceil(elapsedMinutes(startIso, endIso) / 60));
    return { hours, amount: hours * rateFor(locker) };
  }
  function fmtTime(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (isNaN(d.getTime())) return '—';
    return d.toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  }
  function fmtDuration(mins) {
    const h = Math.floor(mins / 60), m = mins % 60;
    return (h ? h + 'h ' : '') + (m ? m + 'm' : (h ? '' : '0m')).trim();
  }
  function genPin() { return String(Math.floor(1000 + Math.random() * 9000)); }
  function genId(prefix) { return prefix + Date.now().toString(36).toUpperCase() + Math.floor(Math.random() * 90 + 10); }

  let toastTimer = null;
  function toast(msg, isError) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.toggle('error', !!isError);
    el.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  function openModal(html) {
    $('modalSheet').innerHTML = '<div class="sheet-handle"></div>' + html;
    $('modalBackdrop').classList.remove('hidden');
  }
  function closeModal() {
    $('modalBackdrop').classList.add('hidden');
    $('modalSheet').innerHTML = '';
  }

  function setScreen(name) {
    if (name !== 'auth' && !currentStudent()) { name = 'auth'; }
    ui.screen = name;
    ['auth', 'zones', 'wall', 'my', 'profile'].forEach((s) => {
      $('screen-' + s).classList.toggle('hidden', s !== name);
    });
    $('bottomNav').classList.toggle('hidden', name === 'auth');
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.screen === name);
    });
    renderScreen();
    $('appBody').scrollTop = 0;
  }

  function renderScreen() {
    switch (ui.screen) {
      case 'auth': renderAuth(); break;
      case 'zones': renderZones(); break;
      case 'wall': renderWall(); break;
      case 'my': renderMyLockers(); break;
      case 'profile': renderProfile(); break;
    }
  }

  function updateClock() {
    const d = new Date();
    $('statusTime').textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  }

  function renderAuth() {
    const available = db.lockers.filter((l) => l.status === 'Available').length;
    $('heroZones').textContent = String(db.lockerZones.length);
    $('heroAvailable').textContent = String(available);
    const isLogin = ui.authTab === 'login';
    $('tabLogin').classList.toggle('active', isLogin);
    $('tabLogin').setAttribute('aria-selected', String(isLogin));
    $('tabRegister').classList.toggle('active', !isLogin);
    $('tabRegister').setAttribute('aria-selected', String(!isLogin));
    $('loginForm').classList.toggle('hidden', !isLogin);
    $('registerForm').classList.toggle('hidden', isLogin);
  }

  function doLogin(rollNo, password) {
    const s = db.students.find((x) => x.rollNo.toLowerCase() === String(rollNo || '').trim().toLowerCase());
    if (!s || s.password !== password) {
      $('loginMsg').textContent = 'Invalid Roll No or Password. Try CS101 / 1234.';
      return;
    }
    $('loginMsg').textContent = '';
    $('loginPass').value = '';
    db.currentStudentId = s.id;
    saveDB();
    ui.myTab = 'active';
    setScreen('zones');
    toast('Welcome back, ' + s.name.split(' ')[0] + '!');
  }

  function doRegister() {
    const name = $('regName').value.trim();
    const rollNo = $('regRoll').value.trim();
    const phone = $('regPhone').value.trim();
    const password = $('regPass').value;
    const msg = $('registerMsg');
    if (!name || !rollNo || !phone || !password) { msg.textContent = 'Please fill in all fields.'; return; }
    if (password.length < 4) { msg.textContent = 'Password must be at least 4 characters.'; return; }
    if (!/^\d{7,15}$/.test(phone.replace(/[\s+-]/g, ''))) { msg.textContent = 'Enter a valid phone number.'; return; }
    if (db.students.some((s) => s.rollNo.toLowerCase() === rollNo.toLowerCase())) {
      msg.textContent = 'That Roll No is already registered. Please log in.'; return;
    }
    const student = { id: genId('ST'), name, rollNo, phone, password };
    db.students.push(student);
    db.currentStudentId = student.id;
    saveDB();
    ['regName', 'regRoll', 'regPhone', 'regPass'].forEach((id) => { $(id).value = ''; });
    msg.textContent = '';
    ui.myTab = 'active';
    setScreen('zones');
    toast('Account created! Welcome, ' + name.split(' ')[0] + '.');
  }

  function zoneStats(zoneId) {
    const list = db.lockers.filter((l) => l.zoneId === zoneId);
    const bySize = { Small: 0, Medium: 0, Large: 0 };
    list.forEach((l) => { if (l.status === 'Available') bySize[l.size]++; });
    return {
      total: list.length,
      available: bySize.Small + bySize.Medium + bySize.Large,
      occupied: list.length - (bySize.Small + bySize.Medium + bySize.Large),
      bySize
    };
  }

  function renderZones() {
    const student = currentStudent();
    const totalAvail = db.lockers.filter((l) => l.status === 'Available').length;
    const myActive = studentRentals('Active').length;
    $('zoneGreeting').textContent = 'WELCOME, ' + (student ? student.name.split(' ')[0].toUpperCase() : 'STUDENT');
    $('zoneSummary').innerHTML =
      '<div class="summary-tile"><strong>' + totalAvail + '</strong><span>Available</span></div>' +
      '<div class="summary-tile"><strong>' + (db.lockers.length - totalAvail) + '</strong><span>Occupied</span></div>' +
      '<div class="summary-tile"><strong>' + myActive + '</strong><span>My Active</span></div>';

    $('zoneList').innerHTML = db.lockerZones.map((z) => {
      const st = zoneStats(z.id);
      const pct = st.total ? Math.round((st.available / st.total) * 100) : 0;
      return '<button type="button" class="zone-card" data-zone="' + esc(z.id) + '">' +
        '<div class="zone-top">' +
          '<div class="zone-icon" aria-hidden="true">' + esc(z.icon) + '</div>' +
          '<div><div class="zone-name">' + esc(z.name) + '</div>' +
          '<div class="zone-sub">' + esc(z.tag) + ' · ' + st.available + ' of ' + st.total + ' free</div></div>' +
          '<span class="zone-arrow">›</span>' +
        '</div>' +
        '<div class="zone-breakdown">' +
          ['Small', 'Medium', 'Large'].map((size) =>
            '<div class="size-pill' + (st.bySize[size] === 0 ? ' zero' : '') + '">' +
              '<b>' + st.bySize[size] + '</b><small>' + size + ' · ' + rupee(SIZE_RATES[size]) + '</small>' +
            '</div>').join('') +
        '</div>' +
        '<div class="zone-progress"><i style="width:' + pct + '%"></i></div>' +
      '</button>';
    }).join('');
  }

  function renderWall() {
    const zone = getZone(ui.wallZoneId) || db.lockerZones[0];
    if (!zone) { setScreen('zones'); return; }
    ui.wallZoneId = zone.id;
    $('wallZoneName').textContent = zone.name;
    const st = zoneStats(zone.id);
    $('wallCount').textContent = st.available + ' free / ' + st.total;
    document.querySelectorAll('#sizeChips .chip').forEach((chip) => {
      chip.classList.toggle('active', chip.dataset.size === ui.sizeFilter);
    });

    const list = db.lockers.filter((l) => l.zoneId === zone.id &&
      (ui.sizeFilter === 'All' || l.size === ui.sizeFilter))
      .sort((a, b) => Number(a.lockerNumber) - Number(b.lockerNumber));

    $('lockerGrid').innerHTML = list.length ? list.map((l) =>
      '<button type="button" class="locker-door ' + (l.status === 'Available' ? 'available' : 'occupied') + '" ' +
        'data-locker="' + esc(l.id) + '" aria-label="Locker ' + esc(l.lockerNumber) + ', ' + esc(l.size) + ', ' + esc(l.status) + '">' +
        '<span class="locker-num">' + esc(l.lockerNumber) + '</span>' +
        '<span class="locker-size">' + esc(l.size) + '</span>' +
        '<span class="locker-rate">' + rupee(rateFor(l)) + '/hr</span>' +
        '<span class="locker-handle"></span>' +
      '</button>').join('') :
      '<div class="empty-state" style="grid-column:1/-1"><strong>No lockers</strong>Try a different size filter.</div>';
  }

  function openBookModal(locker) {
    const zone = getZone(locker.zoneId);
    const rate = rateFor(locker);
    openModal(
      '<button type="button" class="modal-close" data-action="close" aria-label="Close">×</button>' +
      '<div class="eyebrow">NEW BOOKING</div>' +
      '<h3 class="sheet-title">Book Locker #' + esc(locker.lockerNumber) + '</h3>' +
      '<p class="sheet-sub">Confirm your reservation to generate a 4-digit Access PIN.</p>' +
      '<div class="book-summary">' +
        '<div><small>Zone</small><b>' + esc(zone ? zone.name : locker.zoneName) + '</b></div>' +
        '<div><small>Size</small><b>' + esc(locker.size) + '</b></div>' +
        '<div><small>Hourly Rate</small><b>' + rupee(rate) + ' / hour</b></div>' +
        '<div><small>Status</small><b style="color:var(--green)">Available</b></div>' +
      '</div>' +
      '<div class="fee-box"><span>Due at unlock<br /><small>Minimum 1 hour charge</small></span>' +
        '<strong>' + rupee(rate) + '+</strong></div>' +
      '<button type="button" class="btn btn-primary btn-block" data-action="confirm-book" data-id="' + esc(locker.id) + '">Confirm Booking</button>'
    );
  }

  function confirmBooking(lockerId) {
    const locker = getLocker(lockerId);
    if (!locker || locker.status !== 'Available') {
      closeModal(); renderScreen(); toast('That locker was just taken. Pick another one.', true); return;
    }
    if (!currentStudent()) { closeModal(); setScreen('auth'); return; }
    const pin = genPin();
    const rental = {
      id: genId('RN'),
      studentId: db.currentStudentId,
      lockerId: locker.id,
      lockerNumber: locker.lockerNumber,
      zoneName: locker.zoneName,
      accessPin: pin,
      startTime: new Date().toISOString(),
      endTime: null,
      totalFee: null,
      status: 'Active'
    };
    locker.status = 'Occupied';
    db.rentals.push(rental);
    saveDB();
    renderScreen();

    openModal(
      '<button type="button" class="modal-close" data-action="close" aria-label="Close">×</button>' +
      '<div class="eyebrow">BOOKING CONFIRMED</div>' +
      '<h3 class="sheet-title">Locker #' + esc(locker.lockerNumber) + ' is yours</h3>' +
      '<p class="sheet-sub">' + esc(locker.zoneName) + ' · ' + esc(locker.size) + ' · ' + rupee(rateFor(locker)) + '/hr</p>' +
      '<div class="pin-display">' +
        '<small>Your 4-Digit Access PIN</small>' +
        '<div class="pin-digits">' + esc(pin) + '</div>' +
        '<div class="pin-note">Enter this PIN when you unlock &amp; end your rental.</div>' +
      '</div>' +
      '<div class="sheet-actions">' +
        '<button type="button" class="btn btn-outline" data-action="go-wall">Back to Wall</button>' +
        '<button type="button" class="btn btn-primary" data-action="go-my">My Lockers</button>' +
      '</div>'
    );
    toast('Locker #' + locker.lockerNumber + ' booked · PIN ' + pin);
  }

  function renderMyLockers() {
    const active = studentRentals('Active');
    const history = studentRentals('Completed').sort((a, b) => new Date(b.endTime || b.startTime) - new Date(a.endTime || a.startTime));
    $('activeCount').textContent = String(active.length);
    $('historyCount').textContent = String(history.length);
    const isActive = ui.myTab === 'active';
    $('tabActive').classList.toggle('active', isActive);
    $('tabActive').setAttribute('aria-selected', String(isActive));
    $('tabHistory').classList.toggle('active', !isActive);
    $('tabHistory').setAttribute('aria-selected', String(!isActive));
    $('activeList').classList.toggle('hidden', !isActive);
    $('historyList').classList.toggle('hidden', isActive);

    $('activeList').innerHTML = active.length ? active.map((r) => {
      const l = getLocker(r.lockerId);
      const size = l ? l.size : 'Medium';
      const rate = rateFor(l || {});
      const est = calcFee(l || { size }, r.startTime);
      const mins = elapsedMinutes(r.startTime);
      return '<div class="rental-card">' +
        '<div class="rental-top">' +
          '<div class="rental-door">' + esc(r.lockerNumber) + '</div>' +
          '<div><div class="rental-title">Locker #' + esc(r.lockerNumber) + '</div>' +
          '<div class="rental-sub">' + esc(r.zoneName) + ' · ' + esc(size) + ' · ' + rupee(rate) + '/hr</div></div>' +
          '<span class="status-tag active">Active</span>' +
        '</div>' +
        '<div class="rental-meta">' +
          '<div><small>Started</small><b>' + esc(fmtTime(r.startTime)) + '</b></div>' +
          '<div><small>Elapsed</small><b>' + esc(fmtDuration(mins)) + '</b></div>' +
        '</div>' +
        '<div class="pin-chip">🔑 Access PIN: ' + esc(r.accessPin) + '</div>' +
        '<div class="rental-actions">' +
          '<div class="est-fee">Est. fee (' + est.hours + 'h min)<strong>' + rupee(est.amount) + '</strong></div>' +
          '<button type="button" class="btn btn-primary btn-sm" data-action="unlock" data-id="' + esc(r.id) + '">Unlock &amp; End Rental</button>' +
        '</div>' +
      '</div>';
    }).join('') : emptyRental('No active rentals', 'Head to Zones and book an available green locker.');

    $('historyList').innerHTML = history.length ? history.map((r) => {
      const l = getLocker(r.lockerId);
      const size = l ? l.size : 'Medium';
      const mins = elapsedMinutes(r.startTime, r.endTime);
      const hours = Math.max(1, Math.ceil(mins / 60));
      return '<div class="rental-card">' +
        '<div class="rental-top">' +
          '<div class="rental-door">' + esc(r.lockerNumber) + '</div>' +
          '<div><div class="rental-title">Locker #' + esc(r.lockerNumber) + '</div>' +
          '<div class="rental-sub">' + esc(r.zoneName) + ' · ' + esc(size) + '</div></div>' +
          '<span class="status-tag completed">Completed</span>' +
        '</div>' +
        '<div class="rental-meta">' +
          '<div><small>Started</small><b>' + esc(fmtTime(r.startTime)) + '</b></div>' +
          '<div><small>Ended</small><b>' + esc(fmtTime(r.endTime)) + '</b></div>' +
          '<div><small>Duration</small><b>' + hours + ' hr' + (hours > 1 ? 's' : '') + '</b></div>' +
          '<div><small>Final Fee</small><b style="color:var(--green)">' + rupee(r.totalFee) + '</b></div>' +
        '</div>' +
      '</div>';
    }).join('') : emptyRental('No rental history yet', 'Completed rentals will appear here after you unlock.');
  }

  function emptyRental(title, sub) {
    return '<div class="card empty-state"><strong>' + esc(title) + '</strong>' + esc(sub) + '</div>';
  }

  function openUnlockModal(rental) {
    const l = getLocker(rental.lockerId);
    const est = calcFee(l || {}, rental.startTime);
    openModal(
      '<button type="button" class="modal-close" data-action="close" aria-label="Close">×</button>' +
      '<div class="eyebrow">END RENTAL</div>' +
      '<h3 class="sheet-title">Unlock Locker #' + esc(rental.lockerNumber) + '</h3>' +
      '<p class="sheet-sub">' + esc(rental.zoneName) + ' · Enter your 4-digit Access PIN to unlock and pay.</p>' +
      '<label class="field"><span>4-Digit Access PIN</span>' +
        '<input type="text" id="unlockPin" class="pin-input" inputmode="numeric" pattern="[0-9]*" maxlength="4" placeholder="••••" autocomplete="off" />' +
      '</label>' +
      '<p class="form-msg" id="unlockMsg" role="alert"></p>' +
      '<div class="fee-box"><span>Final fee<br /><small>' + est.hours + ' hr' + (est.hours > 1 ? 's' : '') + ' (minimum 1 hour)</small></span>' +
        '<strong>' + rupee(est.amount) + '</strong></div>' +
      '<button type="button" class="btn btn-primary btn-block" data-action="confirm-unlock" data-id="' + esc(rental.id) + '">Unlock &amp; Pay ' + rupee(est.amount) + '</button>'
    );
    const input = $('unlockPin');
    if (input) input.focus();
  }

  function confirmUnlock(rentalId, pin) {
    const rental = db.rentals.find((r) => r.id === rentalId && r.studentId === db.currentStudentId && r.status === 'Active');
    if (!rental) { closeModal(); renderScreen(); toast('Rental not found.', true); return; }
    if (String(pin || '').trim() !== rental.accessPin) {
      const msg = $('unlockMsg');
      if (msg) msg.textContent = 'Incorrect PIN. Please try again.';
      const input = $('unlockPin');
      if (input) { input.value = ''; input.focus(); }
      return;
    }
    const locker = getLocker(rental.lockerId);
    const endTime = new Date().toISOString();
    const fee = calcFee(locker || {}, rental.startTime, endTime);
    rental.endTime = endTime;
    rental.totalFee = fee.amount;
    rental.status = 'Completed';
    if (locker) locker.status = 'Available';
    saveDB();
    closeModal();
    renderScreen();
    toast('Locker #' + rental.lockerNumber + ' unlocked · Final fee ' + rupee(fee.amount));
  }

  function renderProfile() {
    const s = currentStudent();
    if (!s) { setScreen('auth'); return; }
    const initials = s.name.trim().split(/\s+/).slice(0, 2).map((p) => p[0] || '').join('').toUpperCase();
    $('profileCard').innerHTML =
      '<div class="avatar">' + esc(initials || 'ST') + '</div>' +
      '<div><div class="profile-name">' + esc(s.name) + '</div>' +
      '<div class="profile-roll">Roll No: ' + esc(s.rollNo) + ' · Student</div></div>';
    const active = studentRentals('Active').length;
    const completed = studentRentals('Completed');
    const spent = completed.reduce((sum, r) => sum + Number(r.totalFee || 0), 0);
    $('profileStats').innerHTML =
      '<div><strong>' + active + '</strong><span>Active Rentals</span></div>' +
      '<div><strong>' + rupee(spent) + '</strong><span>Total Paid</span></div>' +
      '<div><strong>' + completed.length + '</strong><span>Completed</span></div>' +
      '<div><strong>' + db.lockers.filter((l) => l.status === 'Available').length + '</strong><span>Campus Free</span></div>';
  }

  function openResetModal() {
    openModal(
      '<button type="button" class="modal-close" data-action="close" aria-label="Close">×</button>' +
      '<div class="eyebrow">DEMO DATA</div>' +
      '<h3 class="sheet-title">Reset Demo Data?</h3>' +
      '<p class="sheet-sub">This restores the 24 lockers, 3 zones, demo student (CS101 / 1234) and seeded rentals, and signs you out.</p>' +
      '<div class="sheet-actions">' +
        '<button type="button" class="btn btn-outline" data-action="close">Cancel</button>' +
        '<button type="button" class="btn btn-danger" data-action="confirm-reset">Reset Data</button>' +
      '</div>'
    );
  }

  function bindEvents() {
    $('tabLogin').addEventListener('click', () => { ui.authTab = 'login'; $('loginMsg').textContent = ''; renderAuth(); });
    $('tabRegister').addEventListener('click', () => { ui.authTab = 'register'; $('registerMsg').textContent = ''; renderAuth(); });
    const submitLogin = () => doLogin($('loginRoll').value, $('loginPass').value);
    $('loginSubmitBtn').addEventListener('click', submitLogin);
    ['loginRoll', 'loginPass'].forEach((id) => $(id).addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); submitLogin(); }
    }));
    $('registerSubmitBtn').addEventListener('click', doRegister);
    ['regName', 'regRoll', 'regPhone', 'regPass'].forEach((id) => $(id).addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); doRegister(); }
    }));
    $('quickDemoBtn').addEventListener('click', () => doLogin('CS101', '1234'));

    $('zoneList').addEventListener('click', (e) => {
      const card = e.target.closest('.zone-card');
      if (!card || !getZone(card.dataset.zone)) return;
      ui.wallZoneId = card.dataset.zone;
      ui.sizeFilter = 'All';
      setScreen('wall');
    });
    $('wallBackBtn').addEventListener('click', () => setScreen('zones'));
    $('sizeChips').addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      ui.sizeFilter = chip.dataset.size;
      renderWall();
    });
    $('lockerGrid').addEventListener('click', (e) => {
      const door = e.target.closest('.locker-door');
      if (!door) return;
      const locker = getLocker(door.dataset.locker);
      if (!locker) return;
      if (locker.status === 'Available') openBookModal(locker);
      else toast('Locker #' + locker.lockerNumber + ' is occupied.', true);
    });

    $('tabActive').addEventListener('click', () => { ui.myTab = 'active'; renderMyLockers(); });
    $('tabHistory').addEventListener('click', () => { ui.myTab = 'history'; renderMyLockers(); });
    $('activeList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action="unlock"]');
      if (!btn) return;
      const rental = db.rentals.find((r) => r.id === btn.dataset.id);
      if (rental) openUnlockModal(rental);
    });

    $('bottomNav').addEventListener('click', (e) => {
      const btn = e.target.closest('.nav-item');
      if (btn) setScreen(btn.dataset.screen);
    });

    $('modalBackdrop').addEventListener('click', (e) => {
      if (e.target === $('modalBackdrop')) closeModal();
    });
    $('modalSheet').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'close') closeModal();
      else if (action === 'confirm-book') confirmBooking(btn.dataset.id);
      else if (action === 'go-wall') { closeModal(); setScreen('wall'); }
      else if (action === 'go-my') { ui.myTab = 'active'; closeModal(); setScreen('my'); }
      else if (action === 'unlock') {
        const rental = db.rentals.find((r) => r.id === btn.dataset.id);
        if (rental) openUnlockModal(rental);
      } else if (action === 'confirm-unlock') {
        const input = $('unlockPin');
        confirmUnlock(btn.dataset.id, input ? input.value : '');
      } else if (action === 'confirm-reset') {
        seedDB();
        closeModal();
        ui = { screen: 'auth', authTab: 'login', myTab: 'active', wallZoneId: null, sizeFilter: 'All' };
        setScreen('auth');
        toast('Demo data reset — ready to test again.');
      }
    });
    $('modalSheet').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && $('unlockPin') && e.target === $('unlockPin')) {
        e.preventDefault();
        confirmUnlock($('modalSheet').querySelector('[data-action="confirm-unlock"]').dataset.id, $('unlockPin').value);
      }
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('modalBackdrop').classList.contains('hidden')) closeModal();
    });

    $('resetBtn').addEventListener('click', openResetModal);
    $('profileResetBtn').addEventListener('click', openResetModal);
    $('logoutBtn').addEventListener('click', () => {
      db.currentStudentId = null;
      saveDB();
      ui.myTab = 'active';
      setScreen('auth');
      toast('You have been logged out.');
    });
  }

  function init() {
    db = loadDB();
    updateClock();
    setInterval(updateClock, 30000);
    bindEvents();
    if (currentStudent()) setScreen('zones');
    else setScreen('auth');
  }

  init();
})();
