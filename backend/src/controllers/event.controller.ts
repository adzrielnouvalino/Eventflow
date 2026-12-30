import type { Request, Response } from 'express';
import { removeFileSafe } from '../middlewares/upload.middleware';
import {
  createEvent,
  deleteEvent,
  getAdminEvents,
  getPublicEventBySlug,
  getPublicEvents,
  updateEvent,
  updateEventStatus,
  type RawEventPayload,
} from '../services/event.service';
import {
  AppError,
  getParamString,
  getQueryString,
  sendSuccess,
} from '../utils/response';

function parseEventIdParam(rawId: string | string[] | undefined): number {
  const idText = getParamString(rawId).trim();
  const parsed = Number(idText);
  if (!/^\d+$/.test(idText) || !Number.isInteger(parsed) || parsed <= 0) {
    throw new AppError('Parameter ID event tidak valid.', 400);
  }
  return parsed;
}

export async function listPublicEventsController(req: Request, res: Response): Promise<void> {
  const search = getQueryString(req.query.search);
  const filter = getQueryString(req.query.filter);

  const events = await getPublicEvents({ search, filter });
  sendSuccess(res, 'Daftar event berhasil diambil.', events, 200);
}

export async function listAdminEventsController(req: Request, res: Response): Promise<void> {
  const search = getQueryString(req.query.search);
  const status = getQueryString(req.query.status);

  const events = await getAdminEvents({ search, status });
  sendSuccess(res, 'Daftar seluruh event admin berhasil diambil.', events, 200);
}

export async function getEventBySlugController(req: Request, res: Response): Promise<void> {
  const slug = getParamString(req.params.slug);
  const event = await getPublicEventBySlug(slug);
  sendSuccess(res, 'Detail event berhasil diambil.', event, 200);
}

export async function createEventController(req: Request, res: Response): Promise<void> {
  try {
    const event = await createEvent((req.body ?? {}) as RawEventPayload, req.file);
    sendSuccess(res, 'Event baru berhasil dibuat.', event, 201);
  } catch (err) {
    removeFileSafe(req.file?.path);
    throw err;
  }
}

export async function updateEventController(req: Request, res: Response): Promise<void> {
  try {
    const eventId = parseEventIdParam(req.params.id);
    const event = await updateEvent(eventId, (req.body ?? {}) as RawEventPayload, req.file);
    sendSuccess(res, 'Data event berhasil diperbarui.', event, 200);
  } catch (err) {
    removeFileSafe(req.file?.path);
    throw err;
  }
}

export async function updateEventStatusController(req: Request, res: Response): Promise<void> {
  const eventId = parseEventIdParam(req.params.id);
  const { status } = (req.body ?? {}) as { status?: unknown };
  const event = await updateEventStatus(eventId, status);
  sendSuccess(res, 'Status event berhasil diperbarui.', event, 200);
}

export async function deleteEventController(req: Request, res: Response): Promise<void> {
  const eventId = parseEventIdParam(req.params.id);
  await deleteEvent(eventId);
  sendSuccess(res, 'Event berhasil dihapus.', null, 200);
}
