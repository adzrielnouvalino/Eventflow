import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { AppError, sendError } from '../utils/response';

interface MySqlErrorLike extends Error {
  code?: string;
  errno?: number;
}

interface BodyParserSyntaxError extends SyntaxError {
  status?: number;
  body?: unknown;
}

function isBodyParserSyntaxError(err: unknown): err is BodyParserSyntaxError {
  return (
    err instanceof SyntaxError &&
    typeof (err as BodyParserSyntaxError).status === 'number' &&
    (err as BodyParserSyntaxError).status === 400 &&
    'body' in err
  );
}

function isMySqlError(err: unknown): err is MySqlErrorLike {
  return err instanceof Error && typeof (err as MySqlErrorLike).code === 'string';
}

export function notFoundHandler(req: Request, res: Response): void {
  sendError(res, `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan.`, 404);
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    sendError(res, err.message, err.statusCode, err.data);
    return;
  }

  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      sendError(res, 'Ukuran file melebihi batas maksimal 2 MB.', 400);
      return;
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      sendError(res, 'Nama field unggahan file tidak sesuai.', 400);
      return;
    }
    sendError(res, `Gagal mengunggah file: ${err.message}`, 400);
    return;
  }

  if (isBodyParserSyntaxError(err)) {
    sendError(res, 'Format JSON pada request body tidak valid.', 400);
    return;
  }

  if (err instanceof Error && (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError')) {
    sendError(res, 'Sesi autentikasi tidak valid atau telah kedaluwarsa.', 401);
    return;
  }

  if (isMySqlError(err)) {
    if (err.code === 'ER_DUP_ENTRY') {
      sendError(res, 'Data duplikat terdeteksi. Nilai unik sudah digunakan.', 409);
      return;
    }
    if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2') {
      sendError(res, 'Operasi ditolak karena relasi data tidak valid.', 400);
      return;
    }
  }

  if (process.env.NODE_ENV !== 'production') {
    console.error('[EventFlow Error]', err);
  } else {
    console.error('[EventFlow Error]', err instanceof Error ? err.message : 'Unknown error');
  }

  sendError(res, 'Terjadi kesalahan internal pada server.', 500);
}
