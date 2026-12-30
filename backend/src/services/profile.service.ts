import bcrypt from 'bcryptjs';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/db';
import { toPublicUser } from '../middlewares/auth.middleware';
import {
  AVATAR_PUBLIC_PREFIX,
  removeLocalAvatarByUrl,
} from '../middlewares/upload.middleware';
import type {
  PaymentStatus,
  ProfileSummaryDTO,
  PublicUser,
  UserAttendanceHistoryItem,
  UserRow,
} from '../types/models';
import { AppError, toIsoString } from '../utils/response';
import {
  mapRegistrationWithDetails,
  REGISTRATION_WITH_DETAILS_SELECT,
  type HydratedRegistrationRow,
} from './registration.service';

const BCRYPT_SALT_ROUNDS = 10;

interface ProfileStatsRow extends RowDataPacket {
  registered_events_count: number | string;
  attended_events_count: number | string;
  pending_payments_count: number | string;
}

interface UserAttendanceQueryRow extends RowDataPacket {
  attendance_id: number;
  registration_id: number;
  checked_in_at: Date | string;
  ticket_code: string | null;
  event_id: number;
  event_title: string;
  event_slug: string;
  event_date: Date | string;
  event_location: string;
  event_banner_url: string;
  event_price: number;
  payment_status: PaymentStatus;
}

export async function getProfileSummary(user: PublicUser): Promise<ProfileSummaryDTO> {
  const [statsResult, recentResult] = await Promise.all([
    pool.execute<ProfileStatsRow[]>(
      `SELECT
         COALESCE(SUM(r.payment_status IN ('free', 'pending', 'verified')), 0) AS registered_events_count,
         COALESCE(SUM(a.id IS NOT NULL), 0) AS attended_events_count,
         COALESCE(SUM(r.payment_status = 'pending'), 0) AS pending_payments_count
       FROM registrations r
       INNER JOIN events e ON e.id = r.event_id
       LEFT JOIN attendances a ON a.registration_id = r.id
       WHERE r.user_id = ?`,
      [user.id]
    ),
    pool.execute<HydratedRegistrationRow[]>(
      `${REGISTRATION_WITH_DETAILS_SELECT}
       WHERE r.user_id = ?
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT 5`,
      [user.id]
    ),
  ]);

  const statsRow = statsResult[0][0];
  const recentRows = recentResult[0];

  return {
    profile: user,
    stats: {
      registered_events_count: Number(statsRow?.registered_events_count ?? 0),
      attended_events_count: Number(statsRow?.attended_events_count ?? 0),
      pending_payments_count: Number(statsRow?.pending_payments_count ?? 0),
    },
    recent_activities: recentRows.map(mapRegistrationWithDetails),
  };
}

export async function getUserAttendanceHistory(
  userId: number
): Promise<UserAttendanceHistoryItem[]> {
  const [rows] = await pool.execute<UserAttendanceQueryRow[]>(
    `SELECT
       a.id AS attendance_id,
       a.registration_id,
       a.checked_in_at,
       r.ticket_code,
       e.id AS event_id,
       e.title AS event_title,
       e.slug AS event_slug,
       e.event_date,
       e.location AS event_location,
       e.banner_url AS event_banner_url,
       e.price AS event_price,
       r.payment_status
     FROM attendances a
     INNER JOIN registrations r ON r.id = a.registration_id
     INNER JOIN events e ON e.id = r.event_id
     WHERE r.user_id = ?
     ORDER BY a.checked_in_at DESC, a.id DESC`,
    [userId]
  );

  return rows.map((row) => ({
    attendance_id: Number(row.attendance_id),
    registration_id: Number(row.registration_id),
    checked_in_at: toIsoString(row.checked_in_at),
    ticket_code: row.ticket_code ?? '',
    event_id: Number(row.event_id),
    event_title: row.event_title,
    event_slug: row.event_slug,
    event_date: toIsoString(row.event_date),
    event_location: row.event_location,
    event_banner_url: row.event_banner_url,
    event_price: Number(row.event_price),
    payment_status: row.payment_status,
  }));
}

export interface UpdateProfileInput {
  name?: unknown;
  institution?: unknown;
}

export async function updateUserProfile(
  userId: number,
  input: UpdateProfileInput,
  uploadedFile?: Express.Multer.File
): Promise<PublicUser> {
  const [existingRows] = await pool.execute<UserRow[]>(
    'SELECT id, name, email, role, institution, avatar_url, created_at FROM users WHERE id = ? LIMIT 1',
    [userId]
  );

  if (existingRows.length === 0) {
    throw new AppError('Akun pengguna tidak ditemukan.', 404);
  }

  const existing = existingRows[0];
  const name =
    typeof input.name === 'string' ? input.name.trim() : existing.name;
  const institution =
    typeof input.institution === 'string' ? input.institution.trim() : existing.institution;

  if (name.length < 3 || name.length > 150) {
    throw new AppError('Nama lengkap minimal 3 karakter dan maksimal 150 karakter.', 400);
  }
  if (institution.length < 2 || institution.length > 150) {
    throw new AppError('Asal instansi atau kampus minimal 2 karakter dan maksimal 150 karakter.', 400);
  }

  const nextAvatarUrl = uploadedFile
    ? `${AVATAR_PUBLIC_PREFIX}${uploadedFile.filename}`
    : existing.avatar_url;

  await pool.execute<ResultSetHeader>(
    'UPDATE users SET name = ?, institution = ?, avatar_url = ? WHERE id = ?',
    [name, institution, nextAvatarUrl, userId]
  );

  if (uploadedFile && existing.avatar_url && existing.avatar_url !== nextAvatarUrl) {
    removeLocalAvatarByUrl(existing.avatar_url);
  }

  const [updatedRows] = await pool.execute<UserRow[]>(
    'SELECT id, name, email, role, institution, avatar_url, created_at FROM users WHERE id = ? LIMIT 1',
    [userId]
  );

  if (updatedRows.length === 0) {
    throw new AppError('Gagal memuat data profil yang diperbarui.', 500);
  }

  return toPublicUser(updatedRows[0]);
}

export interface ChangePasswordInput {
  current_password?: unknown;
  new_password?: unknown;
  currentPassword?: unknown;
  newPassword?: unknown;
}

export async function changeUserPassword(
  userId: number,
  input: ChangePasswordInput
): Promise<void> {
  const currentPassword =
    typeof input.current_password === 'string'
      ? input.current_password
      : typeof input.currentPassword === 'string'
        ? input.currentPassword
        : '';
  const newPassword =
    typeof input.new_password === 'string'
      ? input.new_password
      : typeof input.newPassword === 'string'
        ? input.newPassword
        : '';

  if (!currentPassword) {
    throw new AppError('Password saat ini wajib diisi.', 400);
  }
  if (newPassword.length < 8 || newPassword.length > 128) {
    throw new AppError('Password baru minimal 8 karakter.', 400);
  }
  if (currentPassword === newPassword) {
    throw new AppError('Password baru harus berbeda dari password saat ini.', 400);
  }

  const [rows] = await pool.execute<UserRow[]>(
    'SELECT id, password_hash FROM users WHERE id = ? LIMIT 1',
    [userId]
  );

  if (rows.length === 0) {
    throw new AppError('Akun pengguna tidak ditemukan.', 404);
  }

  const isValid = await bcrypt.compare(currentPassword, rows[0].password_hash);
  if (!isValid) {
    throw new AppError('Password saat ini tidak sesuai.', 400);
  }

  const newHash = await bcrypt.hash(newPassword, BCRYPT_SALT_ROUNDS);
  await pool.execute<ResultSetHeader>('UPDATE users SET password_hash = ? WHERE id = ?', [
    newHash,
    userId,
  ]);
}
