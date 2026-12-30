-- ============================================================================
-- Migrasi Database EventFlow — Fase 2A
-- Jalankan file ini di MySQL Workbench pada database `eventflow_db` yang sudah
-- dibuat pada Fase 1 (aman untuk Safe Updates Mode MySQL Workbench).
-- ============================================================================

USE eventflow_db;

-- 1. Tambahkan kolom `registered_count` pada tabel `events` untuk kuota transaksional
ALTER TABLE events
  ADD COLUMN registered_count INT UNSIGNED NOT NULL DEFAULT 0 AFTER quota,
  ADD CONSTRAINT chk_events_registered_lte_quota CHECK (registered_count <= quota);

-- 2. Ubah `registrations.ticket_code` menjadi NULLABLE (NULL saat `pending`)
--    dan tambahkan status `'expired'` pada ENUM `payment_status`
--    Catatan: UNIQUE KEY di MySQL mengizinkan banyak nilai NULL dan tetap unik untuk non-NULL.
ALTER TABLE registrations
  MODIFY COLUMN ticket_code VARCHAR(64) NULL DEFAULT NULL,
  MODIFY COLUMN payment_status ENUM('free', 'pending', 'verified', 'rejected', 'cancelled', 'expired') NOT NULL DEFAULT 'pending';

-- 3. Sinkronisasi awal `events.registered_count` dari data `registrations` aktif (jika ada)
UPDATE events e
LEFT JOIN (
  SELECT event_id, COUNT(*) AS active_count
  FROM registrations
  WHERE payment_status IN ('free', 'pending', 'verified')
  GROUP BY event_id
) r ON r.event_id = e.id
SET e.registered_count = COALESCE(r.active_count, 0)
WHERE e.id > 0;
