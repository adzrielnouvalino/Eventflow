-- ============================================================================
-- EventFlow Seed Data (Development / Testing)
-- Jalankan setelah backend/database/schema.sql pada MySQL Workbench.
--
-- Akun default (hash menggunakan bcryptjs cost factor 10):
--   Admin       : admin@eventflow.id   / admin1234
--   Participant : peserta@eventflow.id / peserta1234
-- ============================================================================

USE eventflow_db;

-- ----------------------------------------------------------------------------
-- 1. Seed Users (1 Admin + 1 Participant demo agar mudah uji RBAC & auth)
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO users (name, email, password_hash, role, institution)
VALUES
  (
    'Rizky Pratama',
    'admin@eventflow.id',
    '$2b$10$ozP0y0YYopV7aV6UspBWvuEFjGPEVsamT5skuK5LRt9yZga6r4vgS',
    'admin',
    'Panitia EventFlow Indonesia'
  ),
  (
    'Nadia Kusuma',
    'peserta@eventflow.id',
    '$2b$10$GM019YtDUwPNxAM9c5wvh.1iXdxhvYSKqt0ULN43gBbWpyI9j51JO',
    'participant',
    'Universitas Indonesia'
  );

-- ----------------------------------------------------------------------------
-- 2. Seed Dummy Events
-- Menggunakan tanggal relatif terhadap CURDATE() agar event upcoming selalu
-- berada di masa depan dan event closed di masa lalu saat diuji.
-- Mencakup variasi: open/closed/draft serta gratis (price = 0) & berbayar.
-- ----------------------------------------------------------------------------
INSERT IGNORE INTO events (title, slug, description, event_date, location, quota, price, banner_url, status)
VALUES
  (
    'Seminar Nasional Arsitektur Cloud & AI Modern',
    'seminar-nasional-arsitektur-cloud-ai-modern',
    'Kupas tuntas pola arsitektur cloud-native yang tangguh untuk beban kerja AI modern. Sesi ini membahas strategi efisiensi infrastruktur, keamanan API produksi, observability, serta studi kasus migrasi skala besar bersama praktisi engineering nasional.\n\nPeserta akan mendapatkan akses materi presentasi, sesi tanya jawab interaktif bersama pembicara tamu, serta jejaring komunitas teknologi lintas kampus dan industri.',
    TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 14 DAY), '09:00:00'),
    'Auditorium Pusat Studi Jepang UI, Depok (Hybrid)',
    120,
    0,
    'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1200&q=80',
    'open'
  ),
  (
    'Workshop Intensif Full-Stack TypeScript & System Design',
    'workshop-intensif-fullstack-typescript-system-design',
    'Workshop hands-on sehari penuh merancang dan membangun aplikasi web siap produksi dengan TypeScript, React, Express, dan MySQL. Fokus utama meliputi pencegahan race condition kuota menggunakan transaksi database, autentikasi aman berbasis httpOnly cookie, serta arsitektur service layer bersih.\n\nTermasuk makan siang, modul latihan kode lengkap, review arsitektur kelompok kecil, dan e-sertifikat resmi.',
    TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 21 DAY), '08:30:00'),
    'Soehanna Hall, SCBD Jakarta Selatan',
    40,
    175000,
    'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80',
    'open'
  ),
  (
    'Masterclass UI/UX Research & Design System Enterprise',
    'masterclass-ui-ux-research-design-system-enterprise',
    'Kelas eksklusif berkapasitas terbatas untuk mendalami penyusunan design token, aksesibilitas komponen lintas platform, serta metode usability testing terukur untuk tim produk skala enterprise.\n\nSesi dijalankan dalam format studio kecil dengan evaluasi portofolio langsung bersama Principal Product Designer.',
    TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 28 DAY), '13:00:00'),
    'D.Lab Menteng, Jakarta Pusat',
    20,
    250000,
    'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=1200&q=80',
    'open'
  ),
  (
    'Tech Talk Open Source & Keamanan Aplikasi Web (OWASP)',
    'tech-talk-open-source-keamanan-aplikasi-web-owasp',
    'Diskusi teknis terbuka mengenai mitigasi celah keamanan aplikasi web modern berdasarkan standar OWASP Top 10: pencegahan XSS, pengamanan upload dokumen privat, rate limiting efektif, dan praktik audit dependensi open-source.\n\nTerbuka gratis untuk mahasiswa, developer, dan peneliti keamanan siber.',
    TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 10 DAY), '19:00:00'),
    'Online via Zoom Webinar',
    200,
    0,
    'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=1200&q=80',
    'open'
  ),
  (
    'Simposium Data Engineering & Real-Time Analytics',
    'simposium-data-engineering-realtime-analytics',
    'Pelajari cara merancang data pipeline berkinerja tinggi, orkestrasi streaming event real-time, serta tata kelola data warehouse modern. Menghadirkan pembicara dari berbagai perusahaan fintech dan logistik terkemuka di Indonesia.',
    TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 35 DAY), '09:00:00'),
    'Ballroom Hotel Santika Premiere, Bandung',
    80,
    150000,
    'https://images.unsplash.com/photo-1505373877841-8d25f7d46678?auto=format&fit=crop&w=1200&q=80',
    'open'
  ),
  (
    'Forum Akademik Riset NLP & Bahasa Indonesia',
    'forum-akademik-riset-nlp-bahasa-indonesia',
    'Pertemuan peneliti, dosen, dan mahasiswa dalam membahas perkembangan korpus terbuka Bahasa Indonesia & bahasa daerah, evaluasi model bahasa efisiensi tinggi, serta kolaborasi riset lintas universitas.',
    TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 45 DAY), '10:00:00'),
    'Grha Sabha Pramana UGM, Yogyakarta',
    150,
    0,
    'https://images.unsplash.com/photo-1523580494863-6f3031224c94?auto=format&fit=crop&w=1200&q=80',
    'open'
  ),
  (
    'DevFest Akhir Tahun: Modern Web Performance',
    'devfest-akhir-tahun-modern-web-performance',
    'Rangkuman teknik optimasi Core Web Vitals, strategi caching modern, dan arsitektur frontend ringan untuk jaringan seluler di Indonesia. Event ini telah selesai dilaksanakan.',
    TIMESTAMP(DATE_SUB(CURDATE(), INTERVAL 14 DAY), '09:00:00'),
    'Digital Innovation Lounge, Bandung',
    60,
    0,
    'https://images.unsplash.com/photo-1515187029135-18ee286d815b?auto=format&fit=crop&w=1200&q=80',
    'closed'
  ),
  (
    'Internal Summit Panitia EventFlow Q2 (Draft)',
    'internal-summit-panitia-eventflow-q2',
    'Event masih berstatus draft internal dan belum dipublikasikan ke katalog publik.',
    TIMESTAMP(DATE_ADD(CURDATE(), INTERVAL 60 DAY), '09:00:00'),
    'Jakarta',
    25,
    0,
    'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1200&q=80',
    'draft'
  );
