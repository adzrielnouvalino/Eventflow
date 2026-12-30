import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { UserRole } from '../types/models';
import { AppError } from '../utils/response';

export function requireRole(...allowedRoles: UserRole[]): RequestHandler {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      throw new AppError('Autentikasi diperlukan.', 401);
    }

    if (!allowedRoles.includes(req.user.role)) {
      throw new AppError('Anda tidak memiliki izin untuk mengakses fitur ini.', 403);
    }

    next();
  };
}
