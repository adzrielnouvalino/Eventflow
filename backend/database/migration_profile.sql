-- ============================================================================
-- Migrasi Database EventFlow — Fitur Profil Pengguna & Bookmark Event
-- Jalankan file ini di MySQL Workbench pada database `eventflow_db`.
-- ============================================================================

USE eventflow_db;

-- 1. Tambahkan kolom `avatar_url` pada tabel `users`
ALTER TABLE users
  ADD COLUMN avatar_url VARCHAR(255) NULL DEFAULT NULL AFTER institution;

-- 2. Buat tabel `event_bookmarks` untuk menyimpan event favorit pengguna
CREATE TABLE IF NOT EXISTS event_bookmarks (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  event_id INT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_event_bookmarks_user_event (user_id, event_id),
  KEY idx_event_bookmarks_user_created (user_id, created_at),
  CONSTRAINT fk_event_bookmarks_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_event_bookmarks_event
    FOREIGN KEY (event_id) REFERENCES events (id)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
