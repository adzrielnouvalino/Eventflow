import type { Request, Response } from 'express';
import { getAttendanceHistory, processQrCheckIn } from '../services/attendance.service';
import { AppError, getQueryString, sendError, sendSuccess } from '../utils/response';

function parseOptionalPositiveInt(raw: unknown, fieldName: string): number | undefined {
  if (raw === undefined || raw === null || raw === '') {
    return undefined;
  }
  const str = typeof raw === 'number' ? String(raw) : typeof raw === 'string' ? raw.trim() : '';
  const parsed = Number(str);
  if (!/^\d+$/.test(str) || !Number.isInteger(parsed) || parsed <= 0) {
    throw new AppError(`Parameter ${fieldName} tidak valid.`, 400);
  }
  return parsed;
}

export async function checkInController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError('Autentikasi diperlukan.', 401);
  }

  const body = (req.body ?? {}) as {
    ticket_code?: unknown;
    ticketCode?: unknown;
    event_id?: unknown;
    eventId?: unknown;
  };

  const rawCode = body.ticket_code ?? body.ticketCode;
  if (typeof rawCode !== 'string' || !rawCode.trim()) {
    throw new AppError('Kode tiket (ticket_code) wajib diisi.', 400);
  }

  const expectedEventId = parseOptionalPositiveInt(body.event_id ?? body.eventId, 'event_id');
  const result = await processQrCheckIn(rawCode, req.user.id, expectedEventId);

  if (result.success) {
    sendSuccess(res, result.message, result.data, result.statusCode);
    return;
  }

  sendError(res, result.message, result.statusCode, result.data);
}

export async function listAttendancesController(req: Request, res: Response): Promise<void> {
  const rawEventId = getQueryString(req.query.event_id) ?? getQueryString(req.query.eventId);
  const rawLimit = getQueryString(req.query.limit);

  const eventId = parseOptionalPositiveInt(rawEventId, 'event_id');
  const limit = parseOptionalPositiveInt(rawLimit, 'limit');

  const history = await getAttendanceHistory({ eventId, limit });
  sendSuccess(res, 'Riwayat kehadiran berhasil diambil.', history, 200);
}
