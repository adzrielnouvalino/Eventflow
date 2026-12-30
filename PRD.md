# Product Requirements Document (PRD) — EventFlow
**Versi:** 1.1 (Production-Ready Architecture)  
**Tipe:** Web App Manajemen Pendaftaran Event & Seminar  
**Strategi Pengerjaan Saat Ini:** Frontend-first (menggunakan mock data + `localStorage` melalui layer `src/services/`), Backend & MySQL dikerjakan pada tahap berikutnya.

---

## 1. Ringkasan Produk
**EventFlow** menyatukan seluruh siklus hidup pengelolaan event dan seminar—mulai dari publikasi katalog, pendaftaran, verifikasi pembayaran, penerbitan E-Ticket berbasis QR Code, hingga presensi real-time—dalam satu aplikasi web *mobile-first*.

### Metrik Keberhasilan
- Waktu pendaftaran peserta hingga mendapatkan tiket/status < **60 detik**.
- Waktu pemindaian QR Code presensi di lokasi < **3 detik/peserta**.
- Nol kasus *overbooking* (pendaftar melebihi kuota).

---

## 2. Tech Stack
- **Frontend:** React + Vite + TypeScript, Tailwind CSS, Framer Motion, Lucide React, React Router DOM, `qrcode.react`, `html5-qrcode`.
- **Backend (Tahap Lanjutan):** Node.js + Express,Typescript `mysql2/promise`, `bcryptjs`, `jsonwebtoken`, `cookie-parser`, `multer`, `helmet`, `cors`, `express-rate-limit`, `nodemailer`.
- **Database (Tahap Lanjutan):** MySQL 8 (`event_management`).

---

## 3. User Roles & Hak Akses (RBAC)
1. **Guest (Publik):** Melihat katalog event, pencarian & filter, detail event + sisa kuota, daftar akun/login.
2. **Participant (Peserta):** Semua akses Guest + mendaftar event, unggah bukti bayar, lihat status verifikasi, akses E-Ticket QR Code, batalkan pendaftaran, unduh materi/e-sertifikat (jika hadir).
3. **Admin (Panitia):** CRUD event, lihat daftar peserta, verifikasi/tolak bukti bayar, scan QR Code presensi, ekspor data peserta (CSV), lihat ringkasan statistik.

---

## 4. Spesifikasi Fitur Fungsional

### F1. Autentikasi & Profil Pengguna
- Registrasi (nama lengkap, email unik, password min. 8 karakter, asal instansi/kampus).
- Login, Logout, dan alur **Lupa Password (Forgot/Reset Password)**.
- Proteksi route: `/admin/*` khusus `admin`, `/my-tickets` khusus user login.

### F2. Katalog & Detail Event (Publik)
- Daftar event dengan banner, judul, tanggal, lokasi (offline/online), harga (`Gratis` / Rupiah), dan indikator sisa kuota.
- Pencarian berdasarkan judul dan filter (Semua, Gratis, Berbayar, Akan Datang).
- Detail event menampilkan deskripsi lengkap, jadwal, lokasi, kuota tersisa real-time, dan tombol aksi dinamis (`Daftar Sekarang`, `Sudah Terdaftar`, `Kuota Penuh`).

### F3. Pendaftaran, Pembayaran & Edge Cases
- **Anti-Duplikasi:** 1 user hanya bisa mendaftar 1 kali per event (`UNIQUE(user_id, event_id)`).
- **Event Gratis:** Status langsung `free` dan E-Ticket QR Code langsung aktif.
- **Event Berbayar:** Status awal `pending` dengan **batas waktu bayar 24 jam** (`payment_deadline`). Peserta mengunggah bukti transfer (JPG/PNG/PDF, maks. 2 MB). QR Code baru aktif setelah Admin mengubah status menjadi `verified`.
- **Pengembalian Kuota & Re-upload:** Jika pembayaran ditolak (`rejected`), dibatalkan (`cancelled`), atau melewati batas waktu 24 jam, kuota otomatis dikembalikan. Peserta yang ditolak dapat mengunggah ulang bukti bayar selama kuota tersedia.
- **Notifikasi Email (Backend):** Pengiriman otomatis konfirmasi pendaftaran, status verifikasi, dan E-Ticket.

### F4. E-Ticket & Presensi QR Code
- Halaman **Tiket Saya (`/my-tickets`)** menampilkan status (`free`, `pending`, `verified`, `rejected`, `cancelled`) dan modal QR Code (`ticket_code`) yang dapat diperbesar.
- **Web QR Scanner (`/admin/scanner`)** menggunakan kamera (`html5-qrcode`) + input manual:
  - Valid & belum check-in → catat kehadiran (notifikasi hijau + nama peserta).
  - Sudah pernah check-in → tolak duplikasi (notifikasi kuning + waktu check-in sebelumnya).
  - Tidak valid / belum terverifikasi → tolak (notifikasi merah).

### F5. Dashboard Admin & Pelaporan
- **Statistik (`/admin`):** Total event aktif, total peserta terdaftar, pembayaran menunggu verifikasi, dan tingkat kehadiran.
- **Manajemen Event (`/admin/events`):** Tambah, edit, hapus, ubah status (`draft`, `open`, `closed`), dan upload banner.
- **Manajemen Peserta (`/admin/registrations`):** Daftar peserta per event, filter status, preview bukti bayar, tombol `Approve`/`Reject`, dan **Export CSV**.

### F6. Pasca-Event (Opsional / Fase Lanjutan)
- Akses materi seminar dan unduh e-sertifikat PDF otomatis hanya terbuka jika status presensi peserta tercatat **Hadir**.

---

## 5. Panduan UI/UX (Mobile-First)
- **Layout:** *Mobile-first responsive* (navigasi bawah/drawer rapi di ponsel, sidebar/topbar bersih di desktop).
- **Palet Warna Tenang:**
  - Background utama: `slate-50` (`#F8FAFC`)
  - Permukaan kartu: Putih (`#FFFFFF`) dengan `border-slate-200`
  - Teks utama & sekunder: `slate-800` dan `slate-500`
  - Aksen utama: `teal-600`
  - Status semantik lembut: `emerald-600` (sukses/hadir), `amber-600` (pending), `rose-600` (ditolak/penuh)
- **Animasi (Framer Motion):** Transisi halaman halus, *staggered reveal* pada kartu event, dan *micro-interaction* pada tombol/modal QR. Hindari desain terlalu ramai.

---

## 6. Model Data & Skema Database (MySQL)
*Catatan untuk Frontend: Gunakan nama properti TypeScript yang sama persis dengan kolom di bawah ini dan bungkus seluruh operasi data di `src/services/` agar mudah disambungkan ke REST API nanti.*

- **`users`**: `id`, `name`, `email`, `password_hash`, `role` (`admin` | `participant`), `institution`, `reset_token`, `reset_token_expires`, `created_at`
- **`events`**: `id`, `title`, `slug`, `description`, `event_date`, `location`, `quota`, `price`, `banner_url`, `status` (`draft` | `open` | `closed`), `created_at`
- **`registrations`**: `id`, `user_id`, `event_id`, `ticket_code`, `payment_status` (`free` | `pending` | `verified` | `rejected` | `cancelled`), `payment_proof_path`, `payment_deadline`, `created_at`
- **`attendances`**: `id`, `registration_id`, `checked_in_at`, `checked_in_by`

---

## 7. Standar Keamanan & Non-Fungsional (v1.1)
1. **Autentikasi & XSS:** JWT disimpan di `httpOnly`, `Secure`, `SameSite` cookie (bukan `localStorage` pada tahap produksi), dilengkapi `helmet` dan CORS terbatas.
2. **Privasi File Bukti Bayar:** Bukti transfer disimpan di direktori privat (bukan publik) dan hanya dapat diakses lewat endpoint terproteksi oleh Admin atau pemilik pendaftaran.
3. **Validasi Upload Ketat:** Rename file otomatis dengan UUID, validasi ekstensi & MIME type, batas ukuran 2 MB.
4. **Rate Limiting:** Terapkan `express-rate-limit` pada endpoint login, register, reset password, dan scan QR.
5. **Integritas Data & Kode Tiket:** Gunakan *prepared statements* (`mysql2/promise`), transaksi MySQL (`SELECT ... FOR UPDATE`) untuk mencegah *race condition* kuota, serta generator kriptografis (`crypto.randomBytes` / UUID v4) untuk `ticket_code`.

---

## 8. Roadmap Pengerjaan
- **Tahap 1 (Frontend Peserta):** Setup Vite + React + TS + Tailwind + Framer Motion, `mockData` + `src/services/`, Katalog, Detail Event, Auth, dan Tiket QR.
- **Tahap 2 (Frontend Admin):** Dashboard statistik, CRUD Event, verifikasi pembayaran, Export CSV, dan QR Scanner kamera.
- **Tahap 3 (Backend & Database):** Setup Express + MySQL, keamanan v1.1, REST API lengkap, dan integrasi `axios` menggantikan mock service.