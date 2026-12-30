import type { Request, Response } from 'express';
import { removeFileSafe } from '../middlewares/upload.middleware';
import {
  approveRegistration,
  cancelRegistration,
  getAdminRegistrations,
  getMyRegistrations,
  getPaymentProofFilePath,
  registerForEvent,
  rejectRegistration,
  uploadPaymentProof,
} from '../services/registration.service';
import { buildCsvString } from '../utils/csv';
import {
  AppError,
  getParamString,
  getQueryString,
  sendSuccess,
} from '../utils/response';

function parsePositiveInt(raw: unknown, fieldLabel: string): number {
  const str = typeof raw === 'number' ? String(raw) : typeof raw === 'string' ? raw.trim() : '';
  const parsed = Number(str);
  if (!/^\d+$/.test(str) || !Number.isInteger(parsed) || parsed <= 0) {
    throw new AppError(`${fieldLabel} tidak valid.`, 400);
  }
  return parsed;
}

export async function createRegistrationController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError('Autentikasi diperlukan.', 401);
  }

  const body = (req.body ?? {}) as { event_id?: unknown; eventId?: unknown };
  const eventId = parsePositiveInt(body.event_id ?? body.eventId, 'Parameter event_id');

  const registration = await registerForEvent(req.user, eventId);
  const message =
    registration.payment_status === 'free'
      ? 'Pendaftaran berhasil. E-Ticket QR Code Anda langsung aktif.'
      : 'Pendaftaran berhasil dicatat. Silakan unggah bukti pembayaran dalam 24 jam.';

  sendSuccess(res, message, registration, 201);
}

export async function getMyRegistrationsController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError('Autentikasi diperlukan.', 401);
  }

  const list = await getMyRegistrations(req.user.id);
  sendSuccess(res, 'Daftar tiket dan pendaftaran Anda berhasil diambil.', list, 200);
}

export async function uploadPaymentProofController(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Autentikasi diperlukan.', 401);
    }

    const registrationId = parsePositiveInt(getParamString(req.params.id), 'ID pendaftaran');

    if (!req.file) {
      throw new AppError('File bukti pembayaran (JPG, PNG, atau PDF) wajib diunggah.', 400);
    }

    const updated = await uploadPaymentProof(registrationId, req.user.id, req.file);
    sendSuccess(
      res,
      'Bukti pembayaran berhasil diunggah dan menunggu verifikasi panitia.',
      updated,
      200
    );
  } catch (err) {
    removeFileSafe(req.file?.path);
    throw err;
  }
}

export async function getPaymentProofController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError('Autentikasi diperlukan.', 401);
  }

  const registrationId = parsePositiveInt(getParamString(req.params.id), 'ID pendaftaran');
  const { absolutePath } = await getPaymentProofFilePath(registrationId, req.user);

  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Disposition', 'inline');
  res.sendFile(absolutePath);
}

export async function cancelRegistrationController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError('Autentikasi diperlukan.', 401);
  }

  const registrationId = parsePositiveInt(getParamString(req.params.id), 'ID pendaftaran');
  const updated = await cancelRegistration(registrationId, req.user.id);
  sendSuccess(res, 'Pendaftaran berhasil dibatalkan dan kuota kursi telah dikembalikan.', updated, 200);
}

export async function listAdminRegistrationsController(req: Request, res: Response): Promise<void> {
  const eventId = getQueryString(req.query.event_id) ?? getQueryString(req.query.eventId);
  const status = getQueryString(req.query.payment_status) ?? getQueryString(req.query.status);
  const attendanceStatus =
    getQueryString(req.query.attendance_status) ?? getQueryString(req.query.attended);
  const search = getQueryString(req.query.search);

  const items = await getAdminRegistrations({
    eventId,
    status,
    attendanceStatus,
    search,
  });

  sendSuccess(res, 'Daftar pendaftaran peserta berhasil diambil.', items, 200);
}

export async function exportRegistrationsCsvController(
  req: Request,
  res: Response
): Promise<void> {
  const eventId = getQueryString(req.query.event_id) ?? getQueryString(req.query.eventId);
  const status = getQueryString(req.query.payment_status) ?? getQueryString(req.query.status);
  const attendanceStatus =
    getQueryString(req.query.attendance_status) ?? getQueryString(req.query.attended);
  const search = getQueryString(req.query.search);

  const items = await getAdminRegistrations({
    eventId,
    status,
    attendanceStatus,
    search,
  });

  const headers = [
    'ID Registrasi',
    'Kode Tiket',
    'Nama Peserta',
    'Email',
    'Instansi',
    'Judul Event',
    'Harga (IDR)',
    'Status Pembayaran',
    'Waktu Daftar',
    'Batas Waktu Bayar',
    'Status Presensi',
    'Waktu Check-in',
    'Diverifikasi Oleh',
    'Catatan Penolakan',
  ];

  const rows = items.map((item) => [
    item.id,
    item.ticket_code ?? '',
    item.user.name,
    item.user.email,
    item.user.institution,
    item.event.title,
    item.event.price,
    item.payment_status,
    item.created_at,
    item.payment_deadline ?? '',
    item.attendance ? 'Hadir' : 'Belum Hadir',
    item.attendance?.checked_in_at ?? '',
    item.verifier_name ?? '',
    item.rejection_reason ?? '',
  ]);

  const csvContent = buildCsvString(headers, rows);
  const dateStamp = new Date().toISOString().slice(0, 10);
  const cleanEventPart =
    eventId && /^\d+$/.test(eventId.trim()) ? `-event-${eventId.trim()}` : '';
  const filename = `eventflow-participants${cleanEventPart}-${dateStamp}.csv`;

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.status(200).send(csvContent);
}

export async function approveRegistrationController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError('Autentikasi diperlukan.', 401);
  }

  const registrationId = parsePositiveInt(getParamString(req.params.id), 'ID pendaftaran');
  const updated = await approveRegistration(registrationId, req.user.id);
  sendSuccess(res, 'Pembayaran berhasil diverifikasi dan E-Ticket telah diterbitkan.', updated, 200);
}

export async function rejectRegistrationController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError('Autentikasi diperlukan.', 401);
  }

  const registrationId = parsePositiveInt(getParamString(req.params.id), 'ID pendaftaran');
  const body = (req.body ?? {}) as { rejection_reason?: unknown; reason?: unknown };
  const reason = body.rejection_reason ?? body.reason;

  const updated = await rejectRegistration(registrationId, req.user.id, reason);
  sendSuccess(res, 'Pembayaran ditolak dan kuota kursi telah dikembalikan.', updated, 200);
}
