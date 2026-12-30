-- ============================================================================
-- EventFlow Database Schema (MySQL 8+) — Diperbarui untuk Fase 2A
-- Sumber kebenaran: PRD.md (v1.1), frontend/src/types/index.ts, & Spesifikasi Fase 2A
-- Nama database mengikuti backend/.env (DB_NAME=eventflow_db)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS eventflow_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE eventflow_db;

-- ----------------------------------------------------------------------------
-- 1. Tabel `users`
-- Menyimpan akun Admin dan Participant serta token reset password sekali pakai.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(191) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin', 'participant') NOT NULL DEFAULT 'participant',
  institution VARCHAR(150) NOT NULL,
  avatar_url VARCHAR(255) NULL DEFAULT NULL,
  reset_token VARCHAR(255) NULL DEFAULT NULL,
  reset_token_expires DATETIME NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_email (email),
  KEY idx_users_reset_token (reset_token),
  KEY idx_users_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Tabel `events`
-- Menyimpan katalog event & seminar beserta kuota, counter registered_count
-- transaksional (anti-overbooking via SELECT ... FOR UPDATE), harga, banner, status.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS events (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(200) NOT NULL,
  slug VARCHAR(220) NOT NULL,
  description TEXT NOT NULL,
  event_date DATETIME NOT NULL,
  location VARCHAR(255) NOT NULL,
  quota INT UNSIGNED NOT NULL,
  registered_count INT UNSIGNED NOT NULL DEFAULT 0,
  price INT UNSIGNED NOT NULL DEFAULT 0,
  banner_url VARCHAR(500) NOT NULL DEFAULT '',
  status ENUM('draft', 'open', 'closed') NOT NULL DEFAULT 'draft',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_events_slug (slug),
  KEY idx_events_status_date (status, event_date),
  KEY idx_events_price (price),
  CONSTRAINT chk_events_quota_positive CHECK (quota >= 1),
  CONSTRAINT chk_events_registered_lte_quota CHECK (registered_count <= quota)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Tabel `registrations`
-- Anti-duplikasi 1 user per event via UNIQUE(user_id, event_id).
-- `ticket_code` bernilai NULL saat event berbayar masih `pending`, dan diisi
-- kode kriptografis unik saat event gratis (`free`) atau disetujui (`verified`).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS registrations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  event_id INT UNSIGNED NOT NULL,
  ticket_code VARCHAR(64) NULL DEFAULT NULL,
  payment_status ENUM('free', 'pending', 'verified', 'rejected', 'cancelled', 'expired') NOT NULL DEFAULT 'pending',
  payment_proof_path VARCHAR(500) NULL DEFAULT NULL,
  payment_deadline DATETIME NULL DEFAULT NULL,
  verified_by INT UNSIGNED NULL DEFAULT NULL,
  verified_at DATETIME NULL DEFAULT NULL,
  rejection_reason VARCHAR(500) NULL DEFAULT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_registrations_user_event (user_id, event_id),
  UNIQUE KEY uq_registrations_ticket_code (ticket_code),
  KEY idx_registrations_event_status_deadline (event_id, payment_status, payment_deadline),
  KEY idx_registrations_status (payment_status),
  KEY idx_registrations_verified_by (verified_by),
  CONSTRAINT fk_registrations_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_registrations_event
    FOREIGN KEY (event_id) REFERENCES events (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_registrations_verified_by
    FOREIGN KEY (verified_by) REFERENCES users (id)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Tabel `attendances`
-- Mencatat presensi check-in QR Code (1 registrasi maksimal 1 kali check-in).
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS attendances (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  registration_id INT UNSIGNED NOT NULL,
  checked_in_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  checked_in_by INT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_attendances_registration (registration_id),
  KEY idx_attendances_checked_in_at (checked_in_at),
  KEY idx_attendances_checked_in_by (checked_in_by),
  CONSTRAINT fk_attendances_registration
    FOREIGN KEY (registration_id) REFERENCES registrations (id)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT fk_attendances_checker
    FOREIGN KEY (checked_in_by) REFERENCES users (id)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Tabel `event_bookmarks`
-- Menyimpan daftar event yang di-bookmark oleh pengguna (1 bookmark per user/event).
-- ----------------------------------------------------------------------------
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
