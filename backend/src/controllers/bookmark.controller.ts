import type { Request, Response } from 'express';
import { addBookmark, getUserBookmarks, removeBookmark } from '../services/bookmark.service';
import { AppError, getParamString, sendSuccess } from '../utils/response';

function parseEventIdParam(raw: string | string[] | undefined): number {
  const idText = getParamString(raw).trim();
  const parsed = Number(idText);
  if (!/^\d+$/.test(idText) || !Number.isInteger(parsed) || parsed <= 0) {
    throw new AppError('Parameter eventId tidak valid.', 400);
  }
  return parsed;
}

export async function listBookmarksController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError('Autentikasi diperlukan.', 401);
  }

  const bookmarks = await getUserBookmarks(req.user.id);
  sendSuccess(res, 'Daftar bookmark event berhasil diambil.', bookmarks, 200);
}

export async function addBookmarkController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError('Autentikasi diperlukan.', 401);
  }

  const eventId = parseEventIdParam(req.params.eventId);
  const bookmarked = await addBookmark(req.user.id, eventId);
  sendSuccess(res, 'Event berhasil disimpan ke bookmark.', bookmarked, 201);
}

export async function removeBookmarkController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError('Autentikasi diperlukan.', 401);
  }

  const eventId = parseEventIdParam(req.params.eventId);
  await removeBookmark(req.user.id, eventId);
  sendSuccess(res, 'Event dihapus dari bookmark.', null, 200);
}
