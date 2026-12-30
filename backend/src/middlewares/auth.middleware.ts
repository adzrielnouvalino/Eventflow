import type { CookieOptions, NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { pool } from '../config/db';
import type { JwtPayloadData, PublicUser, UserRow } from '../types/models';
import { AppError, toIsoString } from '../utils/response';

export const AUTH_COOKIE_NAME = 'eventflow_token';

const DEFAULT_JWT_TTL_MS = 24 * 60 * 60 * 1000; // 1 hari

export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret || secret.length < 16) {
    throw new AppError('Konfigurasi JWT_SECRET belum valid di environment server.', 500);
  }
  return secret;
}

export function parseDurationToMs(raw: string | undefined, fallbackMs = DEFAULT_JWT_TTL_MS): number {
  if (!raw) return fallbackMs;
  const trimmed = raw.trim().toLowerCase();
  if (/^\d+$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return seconds > 0 ? seconds * 1000 : fallbackMs;
  }

  const match = /^(\d+)\s*([smhd])$/.exec(trimmed);
  if (!match) return fallbackMs;

  const value = Number(match[1]);
  const unit = match[2];
  if (!Number.isFinite(value) || value <= 0) return fallbackMs;

  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };

  return value * (multipliers[unit] ?? 1000);
}

export function getAuthCookieOptions(includeMaxAge = true): CookieOptions {
  const isProduction = process.env.NODE_ENV === 'production';

  const options: CookieOptions = {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/',
  };

  if (includeMaxAge) {
    options.maxAge = parseDurationToMs(process.env.JWT_EXPIRES_IN, DEFAULT_JWT_TTL_MS);
  }

  return options;
}

export function signAuthToken(payload: JwtPayloadData): string {
  const ttlMs = parseDurationToMs(process.env.JWT_EXPIRES_IN, DEFAULT_JWT_TTL_MS);
  const expiresInSeconds = Math.max(60, Math.floor(ttlMs / 1000));
  return jwt.sign(payload, getJwtSecret(), { expiresIn: expiresInSeconds });
}

export function toPublicUser(
  row: Pick<UserRow, 'id' | 'name' | 'email' | 'role' | 'institution' | 'avatar_url' | 'created_at'>
): PublicUser {
  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    role: row.role,
    institution: row.institution,
    avatar_url: row.avatar_url ?? null,
    created_at: toIsoString(row.created_at),
  };
}

export async function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const cookies = req.cookies as Record<string, unknown> | undefined;
  const rawToken = cookies?.[AUTH_COOKIE_NAME];

  if (typeof rawToken !== 'string' || !rawToken.trim()) {
    throw new AppError('Autentikasi diperlukan. Silakan masuk terlebih dahulu.', 401);
  }

  let decoded: JwtPayloadData;
  try {
    const verified = jwt.verify(rawToken, getJwtSecret());
    if (
      typeof verified !== 'object' ||
      verified === null ||
      typeof (verified as JwtPayloadData).userId !== 'number'
    ) {
      throw new AppError('Token autentikasi tidak valid.', 401);
    }
    decoded = verified as JwtPayloadData;
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError('Sesi autentikasi tidak valid atau telah kedaluwarsa.', 401);
  }

  const [rows] = await pool.execute<UserRow[]>(
    'SELECT id, name, email, role, institution, avatar_url, created_at FROM users WHERE id = ? LIMIT 1',
    [decoded.userId]
  );

  if (rows.length === 0) {
    throw new AppError('Akun pengguna tidak ditemukan atau sudah tidak aktif.', 401);
  }

  req.user = toPublicUser(rows[0]);
  next();
}
