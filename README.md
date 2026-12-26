# LockerBox — Smart Campus Digital Locker Management System

A final-semester college project: a complete, interactive **campus digital locker booking and management system** built with **HTML, CSS and Vanilla JavaScript** only. All data is stored in the browser's `localStorage`, so it works without a backend, database server or paid APIs.

---

## Project Description

LockerBox lets students find, reserve, unlock and pay for campus lockers across five college zones. Each booking generates a unique booking ID, a random 4-digit Access PIN and a demo QR access pass. Students can unlock and lock a locker multiple times during a rental, extend the rental, cancel eligible bookings, submit complaints and leave feedback.

A separate **Admin Console** provides a sidebar-based dashboard to manage students, lockers, campus zones, bookings, simulated payments, complaints, reports, feedback and settings. Charts, PDF receipts, OTP recovery, payments and locker hardware are **simulated for demonstration** (no real money, SMS, email or hardware is involved).

---

## Objectives

1. Digitise campus locker booking with live availability across zones and locker sizes.
2. Provide secure demo access using a 4-digit PIN, simulated QR pass and OTP recovery.
3. Demonstrate simulated payments, refunds, receipts and revenue tracking.
4. Give administrators simple tools to manage lockers, zones, students, complaints and reports.
5. Build a responsive, easy-to-explain frontend application using only core web technologies.

---

## Technologies Used

| Layer | Technology |
|---|---|
| Structure | HTML5 |
| Styling | CSS3 (custom properties, dark/light mode, responsive layout, animations) |
| Logic | Vanilla JavaScript (ES6+, async/await, event delegation) |
| Storage | Browser `localStorage` (key: `lockerbox_college_v1`) |
| Password & PIN security demo | Web Crypto API (`SHA-256`, `crypto.getRandomValues`) with a `file://` fallback |
| Charts | Chart.js bundled in vendor (built-in CSS chart fallback when offline) |
| PDF receipts | jsPDF bundled in vendor (browser print / Save as PDF fallback when offline) |

No React, Angular, Node.js, PHP, MySQL or paid external services are required.

---

## Main Modules

### Student Application (responsive mobile, tablet and desktop layouts)
- **Login & Registration:** Student/Admin login tabs, full student registration (name, roll number, department, email, mobile, password, confirm password), show/hide password, input validation, duplicate prevention, simulated OTP forgot-password flow, hashed passwords, logout confirmation.
- **Home Dashboard:** Welcome message, student profile strip, total lockers, available lockers, active bookings, upcoming reservations, total amount paid, recent history, notifications and a Book Locker button.
- **Lockers & Locker Wall:** Five campus zones, search locker by number, size filter, availability filter, visual door grid with four status colours — **Green Available, Red Occupied, Blue Reserved, Orange Maintenance**.
- **Booking:** Book Now or Reserve for Later (future date/time only), 1–24 hour duration, estimated price, unique booking ID, random 4-digit PIN, demo QR code, booking rule checks (max 2 active/upcoming bookings, max 24 hours, no duplicate or overlapping bookings, no damaged lockers).
- **My Bookings:** Active / Upcoming / Completed / Cancelled tabs with live rental timer, remaining time, current amount, masked PIN with show/hide, Unlock Locker, Lock Locker (multiple times without ending rental), Show QR Code, Extend Time, Forgot PIN, End Rental, Cancel Booking (with simulated refund), Report Problem and star rating/feedback after completion.
- **Basic Security:** Random PIN via Web Crypto, maximum 3 wrong PIN attempts, 5-minute lockout, OTP-based forgot PIN recovery, locker access history, no Reset Database button for students.
- **Simulated Payments:** UPI, Debit Card, Credit Card and Cash at Counter; processing animation, success and failure screens, pending status, unique transaction ID, payment history, PDF receipt download and simulated refunds on eligible cancellations. Only successful payments count towards total paid and admin revenue.
- **Profile & Support:** Profile photo (optional), edit profile, change password, complaints with admin replies, help, about project and logout.
- **Notifications:** Bell with unread count, booking/cancellation/payment/complaint/maintenance/expiry alerts and Mark All as Read.

### Admin Console (responsive sidebar, drawer on small screens)
- **Dashboard:** 9 KPI cards + monthly revenue bar chart and locker availability pie/doughnut chart built from stored data, recent bookings, feedback average.
- **Students:** Search, details with booking history, block/unblock.
- **Manage Lockers:** Add, edit, delete unused lockers, change size/price, mark maintenance or restore. Lockers with active bookings cannot be deleted.
- **Campus Zones:** Add, edit, remove unused zones, view locker counts.
- **Bookings:** Search all bookings, filter status, view details, cancel eligible bookings, view overdue bookings.
- **Payments:** Daily/monthly/total revenue, pending payments, transaction details, mark cash payments paid.
- **Complaints:** Reply, update status (Pending / In Progress / Resolved), mark the reported locker under maintenance.
- **Reports:** CSV downloads for students, bookings, payments, locker availability, complaints and access history; print report; feedback and average rating.
- **Settings:** Change Small/Medium/Large hourly prices, maximum duration, booking limit, notification preference, dark/light mode and **admin-only Reset Demo Data** with confirmation.

---

## Login Credentials (Demo Only)

| Role | Username / Roll No | Password |
|---|---|---|
| Student | `CS101` | `1234` |
| Admin | `admin` | `admin123` |

All 10 seeded demo student accounts use Roll Numbers `CS101`–`CS103`, `IT501`, `ME201`, `ME202`, `EC301`, `EC302`, `CE401`, `CE402` with password `1234`. These credentials are for college demonstration only.

**Demo data on first load:** 10 students, 5 zones (Library, Academic Block, Sports Complex, Canteen, Hostel), 50 numbered lockers, active/upcoming/completed/cancelled bookings, payment records, complaints, feedback, notifications and locker access history. Data persists across browser refreshes and updates between open tabs using the `storage` event.

---

## How to Run Using VS Code Live Server

1. Open the `LockerBox/1` folder in **VS Code**.
2. Make sure the three project files are together: `index.html`, `style.css`, `app.js` (plus this `README.md`).
3. Install/enable the **Live Server** extension (Ritwick Dey) if not already installed.
4. Right-click `index.html` → **Open with Live Server** (or click **Go Live** in the status bar).
5. The app opens at `http://127.0.0.1:5500/` — sign in with `CS101 / 1234` or switch to **Admin Login** and use `admin / admin123`.
6. Use the **Reset** button in **Admin → Settings** to restore the original demo data at any time.

You can also double-click `index.html` to open it directly in a browser; Web Crypto uses a simple fallback hash on `file://` URLs, and built-in chart/receipt fallbacks work offline.

### Suggested viva demonstration flow
1. Student login → dashboard → choose a zone → search/filter lockers → Book Now → simulated payment → copy the PIN.
2. My Bookings → Unlock Locker (try a wrong PIN once, then the correct PIN) → Lock Locker → Extend Time → End Rental → give feedback.
3. Report a problem → log out → Admin login → reply to the complaint, put the locker under maintenance, export a CSV report, change a price, toggle dark mode.

---

## Limitations

- Frontend prototype only: no server, database or real authentication behind a backend.
- `localStorage` is per browser/device; clearing browser data removes all records.
- Payments, OTP, QR codes and locker unlocking are **simulated** — no real gateway, SMS/email or physical locker hardware.
- The generated QR is a deterministic demo pattern, not a scannable standard QR code.
- Web Crypto `crypto.subtle` is unavailable on plain `file://` URLs in some browsers; a simple fallback hash is used there. For the full Web Crypto behaviour, run through VS Code Live Server.
- Passwords are hashed with SHA-256 + salt for demonstration; production systems should use server-side password hashing (bcrypt/Argon2) and HTTPS.

---

## Future Scope

- Replace `localStorage` with a real backend (PHP/Node.js) and MySQL/MariaDB database.
- Connect a real UPI/payment gateway and SMS/email OTP provider.
- Generate standard scannable QR codes and integrate ESP32/RFID electronic locker locks.
- Add role-based admin accounts, audit logs and attendance/booking analytics.
- Convert the student interface into an Android app (planned as the next stage of this project).

## GitHub Pages
Upload the contents of the extracted folder including vendor to the publishing directory. Keep index.html at its root. The CSS and JS use relative paths. Change the v=3.0 query strings when publishing future edits to those files.

Local and hosted sites have separate browser storage for accounts, theme and bookings. Compare them at the same zoom, window width and theme. The layout uses the full viewport. The admin sidebar stays visible from 1100 CSS pixels.
