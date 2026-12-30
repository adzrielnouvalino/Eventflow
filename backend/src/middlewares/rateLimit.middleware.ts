import { rateLimit } from 'express-rate-limit';
import { sendError } from '../utils/response';

const parsedAuthMax = Number(process.env.AUTH_RATE_LIMIT_MAX ?? 15);
const authMaxRequests = Number.isFinite(parsedAuthMax) && parsedAuthMax > 0 ? parsedAuthMax : 15;

const parsedQrMax = Number(process.env.QR_SCAN_RATE_LIMIT_MAX ?? 60);
const qrMaxRequests = Number.isFinite(parsedQrMax) && parsedQrMax > 0 ? parsedQrMax : 60;

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 menit
  limit: authMaxRequests,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => {
    sendError(
      res,
      'Terlalu banyak permintaan autentikasi. Silakan coba lagi dalam 15 menit.',
      429
    );
  },
});

export const qrScanRateLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 menit
  limit: qrMaxRequests,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  handler: (_req, res) => {
    sendError(
      res,
      'Terlalu banyak pemindaian QR dalam waktu singkat. Silakan tunggu beberapa detik.',
      429
    );
  },
});
