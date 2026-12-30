import fs from 'fs';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/db';
import {
  sendPaymentRejectedEmail,
  sendPaymentVerifiedEmail,
  sendRegistrationConfirmationEmail,
} from '../config/mailer';
import {
  PROOF_STORAGE_PREFIX,
  removeFileSafe,
  removeLocalProofFile,
  resolveProofFilePath,
} from '../middlewares/upload.middleware';
import type {
  AdminRegistrationItem,
  AttendanceDTO,
  AttendanceFilterType,
  EventStatus,
  EventWithQuota,
  PaymentStatus,
  PublicUser,
  RegistrationWithDetails,
} from '../types/models';
import { AppError, toIsoString } from '../utils/response';
import { generateUniqueTicketCode } from '../utils/ticket';

const VALID_PAYMENT_STATUSES: ReadonlySet<PaymentStatus> = new Set([
  'free',
  'pending',
  'verified',
  'rejected',
  'cancelled',
  'expired',
]);

const VALID_ATTENDANCE_FILTERS: ReadonlySet<AttendanceFilterType> = new Set([
  'all',
  'checked_in',
  'not_checked_in',
]);

export interface HydratedRegistrationRow extends RowDataPacket {
  r_id: number;
  r_user_id: number;
  r_event_id: number;
  r_ticket_code: string | null;
  r_payment_status: PaymentStatus;
  r_payment_proof_path: string | null;
  r_payment_deadline: Date | string | null;
  r_verified_by: number | null;
  r_verified_at: Date | string | null;
  r_rejection_reason: string | null;
  r_created_at: Date | string;

  e_id: number;
  e_title: string;
  e_slug: string;
  e_description: string;
  e_event_date: Date | string;
  e_location: string;
  e_quota: number;
  e_registered_count: number;
  e_price: number;
  e_banner_url: string;
  e_status: EventStatus;
  e_created_at: Date | string;

  a_id: number | null;
  a_registration_id: number | null;
  a_checked_in_at: Date | string | null;
  a_checked_in_by: number | null;
}

export interface HydratedAdminRegistrationRow extends HydratedRegistrationRow {
  u_id: number;
  u_name: string;
  u_email: string;
  u_institution: string;
  verifier_name: string | null;
}

interface LockedEventRow extends RowDataPacket {
  id: number;
  title: string;
  event_date: Date | string;
  location: string;
  quota: number;
  registered_count: number;
  price: number;
  status: EventStatus;
  is_upcoming: number;
}

interface LockedRegistrationRow extends RowDataPacket {
  id: number;
  user_id: number;
  event_id: number;
  ticket_code: string | null;
  payment_status: PaymentStatus;
  payment_proof_path: string | null;
  payment_deadline: Date | string | null;
  is_overdue?: number;
}

interface BasicRegistrationLookupRow extends RowDataPacket {
  id: number;
  user_id: number;
  event_id: number;
  payment_proof_path: string | null;
}

export const REGISTRATION_WITH_DETAILS_SELECT = `
  SELECT
    r.id AS r_id,
    r.user_id AS r_user_id,
    r.event_id AS r_event_id,
    r.ticket_code AS r_ticket_code,
    r.payment_status AS r_payment_status,
    r.payment_proof_path AS r_payment_proof_path,
    r.payment_deadline AS r_payment_deadline,
    r.verified_by AS r_verified_by,
    r.verified_at AS r_verified_at,
    r.rejection_reason AS r_rejection_reason,
    r.created_at AS r_created_at,
    e.id AS e_id,
    e.title AS e_title,
    e.slug AS e_slug,
    e.description AS e_description,
    e.event_date AS e_event_date,
    e.location AS e_location,
    e.quota AS e_quota,
    e.registered_count AS e_registered_count,
    e.price AS e_price,
    e.banner_url AS e_banner_url,
    e.status AS e_status,
    e.created_at AS e_created_at,
    a.id AS a_id,
    a.registration_id AS a_registration_id,
    a.checked_in_at AS a_checked_in_at,
    a.checked_in_by AS a_checked_in_by
  FROM registrations r
  INNER JOIN events e ON e.id = r.event_id
  LEFT JOIN attendances a ON a.registration_id = r.id
`;

export const ADMIN_REGISTRATION_SELECT = `
  SELECT
    r.id AS r_id,
    r.user_id AS r_user_id,
    r.event_id AS r_event_id,
    r.ticket_code AS r_ticket_code,
    r.payment_status AS r_payment_status,
    r.payment_proof_path AS r_payment_proof_path,
    r.payment_deadline AS r_payment_deadline,
    r.verified_by AS r_verified_by,
    r.verified_at AS r_verified_at,
    r.rejection_reason AS r_rejection_reason,
    r.created_at AS r_created_at,
    e.id AS e_id,
    e.title AS e_title,
    e.slug AS e_slug,
    e.description AS e_description,
    e.event_date AS e_event_date,
    e.location AS e_location,
    e.quota AS e_quota,
    e.registered_count AS e_registered_count,
    e.price AS e_price,
    e.banner_url AS e_banner_url,
    e.status AS e_status,
    e.created_at AS e_created_at,
    a.id AS a_id,
    a.registration_id AS a_registration_id,
    a.checked_in_at AS a_checked_in_at,
    a.checked_in_by AS a_checked_in_by,
    u.id AS u_id,
    u.name AS u_name,
    u.email AS u_email,
    u.institution AS u_institution,
    v.name AS verifier_name
  FROM registrations r
  INNER JOIN events e ON e.id = r.event_id
  INNER JOIN users u ON u.id = r.user_id
  LEFT JOIN attendances a ON a.registration_id = r.id
  LEFT JOIN users v ON v.id = r.verified_by
`;

function mapEventFromJoinedRow(row: HydratedRegistrationRow): EventWithQuota {
  const quota = Number(row.e_quota);
  const registeredCount = Number(row.e_registered_count);

  return {
    id: Number(row.e_id),
    title: row.e_title,
    slug: row.e_slug,
    description: row.e_description,
    event_date: toIsoString(row.e_event_date),
    location: row.e_location,
    quota,
    price: Number(row.e_price),
    banner_url: row.e_banner_url,
    status: row.e_status,
    created_at: toIsoString(row.e_created_at),
    registered_count: registeredCount,
    remaining_quota: Math.max(0, quota - registeredCount),
  };
}

function mapAttendanceFromJoinedRow(row: HydratedRegistrationRow): AttendanceDTO | null {
  if (row.a_id === null || row.a_registration_id === null || !row.a_checked_in_at) {
    return null;
  }
  return {
    id: Number(row.a_id),
    registration_id: Number(row.a_registration_id),
    checked_in_at: toIsoString(row.a_checked_in_at),
    checked_in_by: Number(row.a_checked_in_by),
  };
}

export function mapRegistrationWithDetails(row: HydratedRegistrationRow): RegistrationWithDetails {
  return {
    id: Number(row.r_id),
    user_id: Number(row.r_user_id),
    event_id: Number(row.r_event_id),
    ticket_code: row.r_ticket_code,
    payment_status: row.r_payment_status,
    payment_proof_path: row.r_payment_proof_path,
    payment_deadline: row.r_payment_deadline ? toIsoString(row.r_payment_deadline) : null,
    created_at: toIsoString(row.r_created_at),
    verified_by: row.r_verified_by !== null ? Number(row.r_verified_by) : null,
    verified_at: row.r_verified_at ? toIsoString(row.r_verified_at) : null,
    rejection_reason: row.r_rejection_reason,
    event: mapEventFromJoinedRow(row),
    attendance: mapAttendanceFromJoinedRow(row),
  };
}

export function mapAdminRegistrationItem(row: HydratedAdminRegistrationRow): AdminRegistrationItem {
  return {
    ...mapRegistrationWithDetails(row),
    user: {
      id: Number(row.u_id),
      name: row.u_name,
      email: row.u_email,
      institution: row.u_institution,
    },
    verifier_name: row.verifier_name,
  };
}

async function getRegistrationWithDetailsById(
  registrationId: number
): Promise<RegistrationWithDetails> {
  const [rows] = await pool.execute<HydratedRegistrationRow[]>(
    `${REGISTRATION_WITH_DETAILS_SELECT} WHERE r.id = ? LIMIT 1`,
    [registrationId]
  );

  if (rows.length === 0) {
    throw new AppError('Data pendaftaran tidak ditemukan.', 404);
  }

  return mapRegistrationWithDetails(rows[0]);
}

export async function getAdminRegistrationById(registrationId: number): Promise<AdminRegistrationItem> {
  const [rows] = await pool.execute<HydratedAdminRegistrationRow[]>(
    `${ADMIN_REGISTRATION_SELECT} WHERE r.id = ? LIMIT 1`,
    [registrationId]
  );

  if (rows.length === 0) {
    throw new AppError('Data pendaftaran tidak ditemukan.', 404);
  }

  return mapAdminRegistrationItem(rows[0]);
}

/**
 * 1. Daftar Event (Participant) dengan transaksi MySQL + SELECT ... FOR UPDATE
 */
export async function registerForEvent(
  participant: PublicUser,
  eventId: number
): Promise<RegistrationWithDetails> {
  const connection = await pool.getConnection();
  let registrationId = 0;
  let oldProofPathToDelete: string | null = null;

  try {
    await connection.beginTransaction();

    // Kunci baris event terlebih dahulu (anti-overbooking & konsistensi urutan lock)
    const [eventRows] = await connection.execute<LockedEventRow[]>(
      `SELECT id, title, event_date, location, quota, registered_count, price, status, (event_date > NOW()) AS is_upcoming
       FROM events
       WHERE id = ?
       FOR UPDATE`,
      [eventId]
    );

    if (eventRows.length === 0 || eventRows[0].status === 'draft') {
      throw new AppError('Event tidak ditemukan.', 404);
    }

    const event = eventRows[0];
    if (event.status !== 'open' || !event.is_upcoming) {
      throw new AppError('Pendaftaran untuk event ini sudah ditutup.', 400);
    }

    // Cek constraint UNIQUE(user_id, event_id)
    const [existingRows] = await connection.execute<LockedRegistrationRow[]>(
      `SELECT id, user_id, event_id, payment_status, payment_proof_path
       FROM registrations
       WHERE user_id = ? AND event_id = ?
       FOR UPDATE`,
      [participant.id, eventId]
    );

    const existingReg = existingRows[0] ?? null;

    if (existingReg) {
      if (
        existingReg.payment_status === 'free' ||
        existingReg.payment_status === 'pending' ||
        existingReg.payment_status === 'verified'
      ) {
        throw new AppError('Anda sudah terdaftar pada event ini.', 409);
      }

      if (existingReg.payment_status === 'rejected') {
        throw new AppError(
          'Bukti pembayaran Anda sebelumnya ditolak. Silakan unggah ulang bukti pembayaran melalui halaman Tiket Saya.',
          409
        );
      }

      // Status `cancelled` atau `expired` diizinkan mendaftar ulang (reset seluruh field lama)
      oldProofPathToDelete = existingReg.payment_proof_path;
    }

    const currentRegistered = Number(event.registered_count);
    const quota = Number(event.quota);
    if (currentRegistered >= quota) {
      throw new AppError('Mohon maaf, kuota pendaftaran event ini sudah penuh.', 409);
    }

    const isFree = Number(event.price) === 0;
    const paymentStatus: 'free' | 'pending' = isFree ? 'free' : 'pending';
    const ticketCode = isFree ? await generateUniqueTicketCode(connection) : null;

    await connection.execute<ResultSetHeader>(
      'UPDATE events SET registered_count = registered_count + 1 WHERE id = ?',
      [eventId]
    );

    if (existingReg) {
      await connection.execute<ResultSetHeader>(
        `UPDATE registrations
         SET ticket_code = ?,
             payment_status = ?,
             payment_proof_path = NULL,
             payment_deadline = ${isFree ? 'NULL' : 'DATE_ADD(NOW(), INTERVAL 24 HOUR)'},
             verified_by = NULL,
             verified_at = NULL,
             rejection_reason = NULL,
             created_at = NOW()
         WHERE id = ?`,
        [ticketCode, paymentStatus, existingReg.id]
      );
      registrationId = Number(existingReg.id);
    } else {
      const [insertResult] = await connection.execute<ResultSetHeader>(
        `INSERT INTO registrations (
           user_id, event_id, ticket_code, payment_status,
           payment_proof_path, payment_deadline, verified_by, verified_at, rejection_reason
         ) VALUES (?, ?, ?, ?, NULL, ${isFree ? 'NULL' : 'DATE_ADD(NOW(), INTERVAL 24 HOUR)'}, NULL, NULL, NULL)`,
        [participant.id, eventId, ticketCode, paymentStatus]
      );
      registrationId = insertResult.insertId;
    }

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  if (oldProofPathToDelete) {
    removeLocalProofFile(oldProofPathToDelete);
  }

  const hydrated = await getRegistrationWithDetailsById(registrationId);

  // Kirim notifikasi email di luar transaksi DB agar tidak menahan koneksi
  try {
    await sendRegistrationConfirmationEmail({
      to: participant.email,
      participantName: participant.name,
      eventTitle: hydrated.event.title,
      eventDateIso: hydrated.event.event_date,
      eventLocation: hydrated.event.location,
      price: hydrated.event.price,
      paymentStatus: hydrated.payment_status === 'free' ? 'free' : 'pending',
      ticketCode: hydrated.ticket_code,
      paymentDeadlineIso: hydrated.payment_deadline,
    });
  } catch (mailErr) {
    console.error('[EventFlow Mailer] Gagal mengirim email konfirmasi pendaftaran:', mailErr);
  }

  return hydrated;
}

/**
 * 2. Tiket Saya (Participant)
 */
export async function getMyRegistrations(userId: number): Promise<RegistrationWithDetails[]> {
  const [rows] = await pool.execute<HydratedRegistrationRow[]>(
    `${REGISTRATION_WITH_DETAILS_SELECT}
     WHERE r.user_id = ?
     ORDER BY r.created_at DESC, r.id DESC`,
    [userId]
  );

  return rows.map(mapRegistrationWithDetails);
}

/**
 * 3A. Upload / Re-upload Bukti Pembayaran (Participant)
 */
export async function uploadPaymentProof(
  registrationId: number,
  userId: number,
  uploadedFile: Express.Multer.File
): Promise<RegistrationWithDetails> {
  const newProofPath = `${PROOF_STORAGE_PREFIX}${uploadedFile.filename}`;
  const connection = await pool.getConnection();
  let oldProofPathToDelete: string | null = null;

  try {
    await connection.beginTransaction();

    const [lookupRows] = await connection.execute<BasicRegistrationLookupRow[]>(
      'SELECT id, user_id, event_id, payment_proof_path FROM registrations WHERE id = ? LIMIT 1',
      [registrationId]
    );

    if (lookupRows.length === 0) {
      throw new AppError('Data pendaftaran tidak ditemukan.', 404);
    }

    if (Number(lookupRows[0].user_id) !== userId) {
      throw new AppError('Anda tidak berhak mengunggah bukti bayar untuk pendaftaran ini.', 403);
    }

    const eventId = Number(lookupRows[0].event_id);

    // Kunci `events` terlebih dahulu lalu `registrations` (anti-deadlock)
    const [eventRows] = await connection.execute<LockedEventRow[]>(
      `SELECT id, title, event_date, location, quota, registered_count, price, status, (event_date > NOW()) AS is_upcoming
       FROM events
       WHERE id = ?
       FOR UPDATE`,
      [eventId]
    );

    if (eventRows.length === 0) {
      throw new AppError('Data event terkait tidak ditemukan.', 404);
    }

    const event = eventRows[0];

    const [regRows] = await connection.execute<LockedRegistrationRow[]>(
      `SELECT id, user_id, event_id, payment_status, payment_proof_path, payment_deadline,
              (payment_deadline IS NOT NULL AND payment_deadline <= NOW()) AS is_overdue
       FROM registrations
       WHERE id = ?
       FOR UPDATE`,
      [registrationId]
    );

    if (regRows.length === 0) {
      throw new AppError('Data pendaftaran tidak ditemukan.', 404);
    }

    const reg = regRows[0];

    if (reg.payment_status === 'pending') {
      if (!reg.payment_proof_path && reg.is_overdue) {
        throw new AppError(
          'Batas waktu pembayaran 24 jam telah berakhir. Silakan daftar ulang jika kuota masih tersedia.',
          400
        );
      }

      oldProofPathToDelete = reg.payment_proof_path;

      await connection.execute<ResultSetHeader>(
        'UPDATE registrations SET payment_proof_path = ? WHERE id = ?',
        [newProofPath, registrationId]
      );
    } else if (reg.payment_status === 'rejected') {
      // Kasus Re-upload setelah rejected: cek status event & kuota dalam transaksi
      if (event.status !== 'open' || !event.is_upcoming) {
        throw new AppError(
          'Event sudah ditutup dan tidak menerima unggah ulang bukti pembayaran.',
          400
        );
      }

      if (Number(event.registered_count) >= Number(event.quota)) {
        throw new AppError(
          'Mohon maaf, kuota event saat ini sudah penuh sehingga tidak dapat mengunggah ulang bukti pembayaran.',
          409
        );
      }

      oldProofPathToDelete = reg.payment_proof_path;

      await connection.execute<ResultSetHeader>(
        'UPDATE events SET registered_count = registered_count + 1 WHERE id = ?',
        [eventId]
      );

      await connection.execute<ResultSetHeader>(
        `UPDATE registrations
         SET payment_status = 'pending',
             payment_proof_path = ?,
             payment_deadline = DATE_ADD(NOW(), INTERVAL 24 HOUR),
             verified_by = NULL,
             verified_at = NULL,
             rejection_reason = NULL
         WHERE id = ?`,
        [newProofPath, registrationId]
      );
    } else {
      throw new AppError(
        'Unggah bukti pembayaran hanya diperbolehkan untuk pendaftaran berstatus pending atau rejected.',
        400
      );
    }

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    removeFileSafe(uploadedFile.path);
    throw err;
  } finally {
    connection.release();
  }

  if (oldProofPathToDelete && oldProofPathToDelete !== newProofPath) {
    removeLocalProofFile(oldProofPathToDelete);
  }

  return getRegistrationWithDetailsById(registrationId);
}

/**
 * 3B. Validasi Akses & Resolve Path File Bukti Pembayaran (Non-Publik: Admin / Pemilik)
 */
export async function getPaymentProofFilePath(
  registrationId: number,
  requester: PublicUser
): Promise<{ absolutePath: string }> {
  const [rows] = await pool.execute<BasicRegistrationLookupRow[]>(
    'SELECT id, user_id, event_id, payment_proof_path FROM registrations WHERE id = ? LIMIT 1',
    [registrationId]
  );

  if (rows.length === 0) {
    throw new AppError('Data pendaftaran tidak ditemukan.', 404);
  }

  const registration = rows[0];
  const isAdmin = requester.role === 'admin';
  const isOwner = Number(registration.user_id) === requester.id;

  if (!isAdmin && !isOwner) {
    throw new AppError('Anda tidak memiliki izin untuk mengakses bukti pembayaran ini.', 403);
  }

  if (!registration.payment_proof_path) {
    throw new AppError('Bukti pembayaran belum diunggah untuk pendaftaran ini.', 404);
  }

  const resolvedPath = resolveProofFilePath(registration.payment_proof_path);
  if (!resolvedPath || !fs.existsSync(resolvedPath)) {
    throw new AppError('File bukti pembayaran tidak ditemukan di server.', 404);
  }

  return { absolutePath: resolvedPath };
}

/**
 * 4A. Pembatalan Pendaftaran oleh Participant (Transaksi + Kembalikan Kuota)
 */
export async function cancelRegistration(
  registrationId: number,
  userId: number
): Promise<RegistrationWithDetails> {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [lookupRows] = await connection.execute<BasicRegistrationLookupRow[]>(
      'SELECT id, user_id, event_id, payment_proof_path FROM registrations WHERE id = ? LIMIT 1',
      [registrationId]
    );

    if (lookupRows.length === 0) {
      throw new AppError('Data pendaftaran tidak ditemukan.', 404);
    }

    if (Number(lookupRows[0].user_id) !== userId) {
      throw new AppError('Anda tidak berhak membatalkan pendaftaran milik pengguna lain.', 403);
    }

    const eventId = Number(lookupRows[0].event_id);

    // Kunci `events` terlebih dahulu lalu `registrations`
    await connection.execute<RowDataPacket[]>(
      'SELECT id, registered_count FROM events WHERE id = ? FOR UPDATE',
      [eventId]
    );

    const [regRows] = await connection.execute<LockedRegistrationRow[]>(
      'SELECT id, payment_status FROM registrations WHERE id = ? FOR UPDATE',
      [registrationId]
    );

    if (regRows.length === 0) {
      throw new AppError('Data pendaftaran tidak ditemukan.', 404);
    }

    const reg = regRows[0];

    if (reg.payment_status === 'cancelled') {
      throw new AppError('Pendaftaran ini sudah dibatalkan sebelumnya.', 400);
    }
    if (reg.payment_status === 'expired') {
      throw new AppError('Pendaftaran yang telah kedaluwarsa tidak dapat dibatalkan.', 400);
    }

    const [attendanceRows] = await connection.execute<RowDataPacket[]>(
      'SELECT id FROM attendances WHERE registration_id = ? LIMIT 1',
      [registrationId]
    );

    if (attendanceRows.length > 0) {
      throw new AppError('Tiket yang sudah melakukan check-in presensi tidak dapat dibatalkan.', 400);
    }

    const wasOccupyingQuota =
      reg.payment_status === 'free' ||
      reg.payment_status === 'pending' ||
      reg.payment_status === 'verified';

    await connection.execute<ResultSetHeader>(
      "UPDATE registrations SET payment_status = 'cancelled' WHERE id = ?",
      [registrationId]
    );

    if (wasOccupyingQuota) {
      await connection.execute<ResultSetHeader>(
        'UPDATE events SET registered_count = GREATEST(0, CAST(registered_count AS SIGNED) - 1) WHERE id = ?',
        [eventId]
      );
    }

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  return getRegistrationWithDetailsById(registrationId);
}

export interface GetAdminRegistrationsParams {
  eventId?: string;
  status?: string;
  attendanceStatus?: string;
  search?: string;
}

/**
 * 4B. Daftar Peserta per Event & Filter Lengkap (Admin)
 */
export async function getAdminRegistrations(
  params: GetAdminRegistrationsParams = {}
): Promise<AdminRegistrationItem[]> {
  const conditions: string[] = [];
  const values: (string | number)[] = [];

  const rawEventId = (params.eventId ?? '').trim().toLowerCase();
  if (rawEventId && rawEventId !== 'all') {
    const parsedEventId = Number(rawEventId);
    if (!/^\d+$/.test(rawEventId) || !Number.isInteger(parsedEventId) || parsedEventId <= 0) {
      throw new AppError('Parameter filter event_id tidak valid.', 400);
    }
    conditions.push('r.event_id = ?');
    values.push(parsedEventId);
  }

  const rawStatus = (params.status ?? 'all').trim().toLowerCase();
  if (rawStatus !== 'all') {
    if (!VALID_PAYMENT_STATUSES.has(rawStatus as PaymentStatus)) {
      throw new AppError(
        'Filter status tidak valid. Gunakan: all, free, pending, verified, rejected, cancelled, atau expired.',
        400
      );
    }
    conditions.push('r.payment_status = ?');
    values.push(rawStatus);
  }

  const rawAttendance = (params.attendanceStatus ?? 'all').trim().toLowerCase();
  if (!VALID_ATTENDANCE_FILTERS.has(rawAttendance as AttendanceFilterType)) {
    throw new AppError(
      'Filter attendance_status tidak valid. Gunakan: all, checked_in, atau not_checked_in.',
      400
    );
  }
  if (rawAttendance === 'checked_in') {
    conditions.push('a.id IS NOT NULL');
  } else if (rawAttendance === 'not_checked_in') {
    conditions.push('a.id IS NULL');
  }

  const search = (params.search ?? '').trim();
  if (search) {
    const likePattern = `%${search}%`;
    conditions.push(
      '(u.name LIKE ? OR u.email LIKE ? OR u.institution LIKE ? OR COALESCE(r.ticket_code, \'\') LIKE ?)'
    );
    values.push(likePattern, likePattern, likePattern, likePattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    ${ADMIN_REGISTRATION_SELECT}
    ${whereClause}
    ORDER BY r.created_at DESC, r.id DESC
  `;

  const [rows] = await pool.execute<HydratedAdminRegistrationRow[]>(sql, values);
  return rows.map(mapAdminRegistrationItem);
}

/**
 * 4C. Approve Pembayaran (Admin) -> status `verified` & terbitkan `ticket_code` unik
 */
export async function approveRegistration(
  registrationId: number,
  adminUserId: number
): Promise<AdminRegistrationItem> {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [lookupRows] = await connection.execute<BasicRegistrationLookupRow[]>(
      'SELECT id, user_id, event_id, payment_proof_path FROM registrations WHERE id = ? LIMIT 1',
      [registrationId]
    );

    if (lookupRows.length === 0) {
      throw new AppError('Data pendaftaran tidak ditemukan.', 404);
    }

    const eventId = Number(lookupRows[0].event_id);

    await connection.execute<RowDataPacket[]>(
      'SELECT id FROM events WHERE id = ? FOR UPDATE',
      [eventId]
    );

    const [regRows] = await connection.execute<LockedRegistrationRow[]>(
      'SELECT id, payment_status, payment_proof_path, ticket_code FROM registrations WHERE id = ? FOR UPDATE',
      [registrationId]
    );

    if (regRows.length === 0) {
      throw new AppError('Data pendaftaran tidak ditemukan.', 404);
    }

    const reg = regRows[0];
    if (reg.payment_status !== 'pending') {
      throw new AppError('Hanya pendaftaran berstatus pending yang dapat diverifikasi.', 400);
    }
    if (!reg.payment_proof_path) {
      throw new AppError(
        'Pendaftaran tidak dapat disetujui karena peserta belum mengunggah bukti pembayaran.',
        400
      );
    }

    const ticketCode = reg.ticket_code || (await generateUniqueTicketCode(connection));

    await connection.execute<ResultSetHeader>(
      `UPDATE registrations
       SET payment_status = 'verified',
           ticket_code = ?,
           verified_by = ?,
           verified_at = NOW(),
           rejection_reason = NULL
       WHERE id = ?`,
      [ticketCode, adminUserId, registrationId]
    );

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  const hydrated = await getAdminRegistrationById(registrationId);

  if (hydrated.ticket_code) {
    try {
      await sendPaymentVerifiedEmail({
        to: hydrated.user.email,
        participantName: hydrated.user.name,
        eventTitle: hydrated.event.title,
        eventDateIso: hydrated.event.event_date,
        eventLocation: hydrated.event.location,
        ticketCode: hydrated.ticket_code,
      });
    } catch (mailErr) {
      console.error('[EventFlow Mailer] Gagal mengirim email verifikasi pembayaran:', mailErr);
    }
  }

  return hydrated;
}

/**
 * 4D. Reject Pembayaran (Admin) -> status `rejected` & kembalikan kuota dalam transaksi
 */
export async function rejectRegistration(
  registrationId: number,
  adminUserId: number,
  rawReason?: unknown
): Promise<AdminRegistrationItem> {
  const reasonText =
    typeof rawReason === 'string' && rawReason.trim() ? rawReason.trim().slice(0, 500) : null;

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [lookupRows] = await connection.execute<BasicRegistrationLookupRow[]>(
      'SELECT id, user_id, event_id, payment_proof_path FROM registrations WHERE id = ? LIMIT 1',
      [registrationId]
    );

    if (lookupRows.length === 0) {
      throw new AppError('Data pendaftaran tidak ditemukan.', 404);
    }

    const eventId = Number(lookupRows[0].event_id);

    await connection.execute<RowDataPacket[]>(
      'SELECT id, registered_count FROM events WHERE id = ? FOR UPDATE',
      [eventId]
    );

    const [regRows] = await connection.execute<LockedRegistrationRow[]>(
      'SELECT id, payment_status FROM registrations WHERE id = ? FOR UPDATE',
      [registrationId]
    );

    if (regRows.length === 0) {
      throw new AppError('Data pendaftaran tidak ditemukan.', 404);
    }

    const reg = regRows[0];
    if (reg.payment_status !== 'pending') {
      throw new AppError('Hanya pendaftaran berstatus pending yang dapat ditolak.', 400);
    }

    await connection.execute<ResultSetHeader>(
      `UPDATE registrations
       SET payment_status = 'rejected',
           verified_by = ?,
           verified_at = NOW(),
           rejection_reason = ?
       WHERE id = ?`,
      [adminUserId, reasonText, registrationId]
    );

    await connection.execute<ResultSetHeader>(
      'UPDATE events SET registered_count = GREATEST(0, CAST(registered_count AS SIGNED) - 1) WHERE id = ?',
      [eventId]
    );

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  const hydrated = await getAdminRegistrationById(registrationId);

  try {
    await sendPaymentRejectedEmail({
      to: hydrated.user.email,
      participantName: hydrated.user.name,
      eventTitle: hydrated.event.title,
      rejectionReason: hydrated.rejection_reason,
    });
  } catch (mailErr) {
    console.error('[EventFlow Mailer] Gagal mengirim email penolakan pembayaran:', mailErr);
  }

  return hydrated;
}
