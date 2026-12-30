import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/db';
import type {
  AttendanceDTO,
  AttendanceHistoryItem,
  AttendanceRow,
  PaymentStatus,
  PreviousAttendanceDTO,
  QrCheckInResultData,
} from '../types/models';
import { AppError, toIsoString } from '../utils/response';
import { getAdminRegistrationById } from './registration.service';

interface TicketLookupRow extends RowDataPacket {
  id: number;
  event_id: number;
  event_title: string;
  ticket_code: string;
  payment_status: PaymentStatus;
}

interface PreviousAttendanceRow extends AttendanceRow {
  checked_in_by_name: string;
}

interface AttendanceHistoryRow extends RowDataPacket {
  id: number;
  registration_id: number;
  checked_in_at: Date | string;
  checked_in_by: number;
  ticket_code: string | null;
  participant_name: string;
  participant_email: string;
  participant_institution: string;
  event_id: number;
  event_title: string;
  payment_status: PaymentStatus;
  checked_in_by_name: string;
}

interface MySqlErrorLike extends Error {
  code?: string;
  errno?: number;
}

export interface CheckInServiceResponse {
  statusCode: number;
  success: boolean;
  message: string;
  data: QrCheckInResultData;
}

const INVALID_STATUS_MESSAGES: Record<
  Exclude<PaymentStatus, 'free' | 'verified'>,
  string
> = {
  pending:
    'Tiket belum aktif: pembayaran masih berstatus Menunggu Verifikasi (Pending).',
  rejected: 'Tiket tidak berlaku: bukti pembayaran berstatus Ditolak (Rejected).',
  cancelled: 'Tiket tidak berlaku: pendaftaran telah Dibatalkan (Cancelled).',
  expired: 'Tiket tidak berlaku: pendaftaran telah Kedaluwarsa (Expired).',
};

function isDuplicateEntryError(err: unknown): boolean {
  return (
    err instanceof Error &&
    ((err as MySqlErrorLike).code === 'ER_DUP_ENTRY' ||
      (err as MySqlErrorLike).errno === 1062)
  );
}

async function getPreviousAttendanceByRegistrationId(
  registrationId: number
): Promise<PreviousAttendanceDTO | null> {
  const [rows] = await pool.execute<PreviousAttendanceRow[]>(
    `SELECT
       a.id,
       a.registration_id,
       a.checked_in_at,
       a.checked_in_by,
       u.name AS checked_in_by_name
     FROM attendances a
     INNER JOIN users u ON u.id = a.checked_in_by
     WHERE a.registration_id = ?
     LIMIT 1`,
    [registrationId]
  );

  if (rows.length === 0) return null;
  const row = rows[0];
  return {
    id: Number(row.id),
    registration_id: Number(row.registration_id),
    checked_in_at: toIsoString(row.checked_in_at),
    checked_in_by: Number(row.checked_in_by),
    checked_in_by_name: row.checked_in_by_name,
  };
}

export async function processQrCheckIn(
  rawTicketCode: string,
  adminUserId: number,
  expectedEventId?: number
): Promise<CheckInServiceResponse> {
  const normalizedCode = rawTicketCode.trim().toUpperCase();
  if (!normalizedCode) {
    throw new AppError('Kode tiket wajib diisi.', 400);
  }

  const [rows] = await pool.execute<TicketLookupRow[]>(
    `SELECT r.id, r.event_id, e.title AS event_title, r.ticket_code, r.payment_status
     FROM registrations r
     INNER JOIN events e ON e.id = r.event_id
     WHERE r.ticket_code = ?
     LIMIT 1`,
    [normalizedCode]
  );

  if (rows.length === 0) {
    return {
      statusCode: 404,
      success: false,
      message: `Kode tiket "${normalizedCode}" tidak ditemukan dalam sistem.`,
      data: {
        outcome: 'invalid',
        ticket_code: normalizedCode,
        reason: 'not_found',
      },
    };
  }

  const target = rows[0];
  const registrationId = Number(target.id);
  const registration = await getAdminRegistrationById(registrationId);

  if (expectedEventId !== undefined && Number(target.event_id) !== expectedEventId) {
    return {
      statusCode: 400,
      success: false,
      message: `Tiket ini terdaftar untuk event "${target.event_title}", bukan untuk event yang sedang dipindai.`,
      data: {
        outcome: 'invalid',
        ticket_code: target.ticket_code,
        reason: 'wrong_event',
        registration,
      },
    };
  }

  if (target.payment_status !== 'free' && target.payment_status !== 'verified') {
    const invalidStatus = target.payment_status;
    return {
      statusCode: 400,
      success: false,
      message: INVALID_STATUS_MESSAGES[invalidStatus],
      data: {
        outcome: 'invalid',
        ticket_code: target.ticket_code,
        reason: invalidStatus,
        registration,
      },
    };
  }

  // Cek cepat sebelum insert, lalu tetap andalkan UNIQUE(registration_id) untuk proteksi race condition
  const existingAttendance = await getPreviousAttendanceByRegistrationId(registrationId);
  if (existingAttendance) {
    return {
      statusCode: 409,
      success: false,
      message:
        'Duplikasi ditolak: peserta dengan tiket ini sudah melakukan check-in sebelumnya.',
      data: {
        outcome: 'duplicate',
        ticket_code: target.ticket_code,
        registration,
        previousAttendance: existingAttendance,
      },
    };
  }

  let insertedAttendanceId = 0;
  try {
    const [insertResult] = await pool.execute<ResultSetHeader>(
      'INSERT INTO attendances (registration_id, checked_in_by) VALUES (?, ?)',
      [registrationId, adminUserId]
    );
    insertedAttendanceId = insertResult.insertId;
  } catch (err) {
    if (isDuplicateEntryError(err)) {
      const [prevAttendance, latestRegistration] = await Promise.all([
        getPreviousAttendanceByRegistrationId(registrationId),
        getAdminRegistrationById(registrationId),
      ]);

      return {
        statusCode: 409,
        success: false,
        message:
          'Duplikasi ditolak: peserta dengan tiket ini sudah melakukan check-in sebelumnya.',
        data: {
          outcome: 'duplicate',
          ticket_code: target.ticket_code,
          registration: latestRegistration,
          previousAttendance: prevAttendance ?? undefined,
        },
      };
    }
    throw err;
  }

  const [attRows] = await pool.execute<AttendanceRow[]>(
    'SELECT id, registration_id, checked_in_at, checked_in_by FROM attendances WHERE id = ? LIMIT 1',
    [insertedAttendanceId]
  );

  const attendance: AttendanceDTO = {
    id: Number(attRows[0].id),
    registration_id: Number(attRows[0].registration_id),
    checked_in_at: toIsoString(attRows[0].checked_in_at),
    checked_in_by: Number(attRows[0].checked_in_by),
  };

  const updatedRegistration = await getAdminRegistrationById(registrationId);

  return {
    statusCode: 201,
    success: true,
    message: 'Check-in presensi berhasil dicatat.',
    data: {
      outcome: 'success',
      ticket_code: target.ticket_code,
      registration: updatedRegistration,
      attendance,
    },
  };
}

export interface GetAttendancesParams {
  eventId?: number;
  limit?: number;
}

export async function getAttendanceHistory(
  params: GetAttendancesParams = {}
): Promise<AttendanceHistoryItem[]> {
  const safeLimit = Math.min(200, Math.max(1, Math.trunc(params.limit ?? 20)));
  const conditions: string[] = [];
  const values: number[] = [];

  if (params.eventId !== undefined) {
    conditions.push('r.event_id = ?');
    values.push(params.eventId);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT
      a.id,
      a.registration_id,
      a.checked_in_at,
      a.checked_in_by,
      r.ticket_code,
      u.name AS participant_name,
      u.email AS participant_email,
      u.institution AS participant_institution,
      e.id AS event_id,
      e.title AS event_title,
      r.payment_status,
      checker.name AS checked_in_by_name
    FROM attendances a
    INNER JOIN registrations r ON r.id = a.registration_id
    INNER JOIN users u ON u.id = r.user_id
    INNER JOIN events e ON e.id = r.event_id
    INNER JOIN users checker ON checker.id = a.checked_in_by
    ${whereClause}
    ORDER BY a.checked_in_at DESC, a.id DESC
    LIMIT ${safeLimit}
  `;

  const [rows] = await pool.execute<AttendanceHistoryRow[]>(sql, values);

  return rows.map((row) => ({
    id: Number(row.id),
    registration_id: Number(row.registration_id),
    checked_in_at: toIsoString(row.checked_in_at),
    checked_in_by: Number(row.checked_in_by),
    ticket_code: row.ticket_code ?? '',
    participant_name: row.participant_name,
    participant_email: row.participant_email,
    participant_institution: row.participant_institution,
    event_id: Number(row.event_id),
    event_title: row.event_title,
    payment_status: row.payment_status,
    checked_in_by_name: row.checked_in_by_name,
  }));
}
