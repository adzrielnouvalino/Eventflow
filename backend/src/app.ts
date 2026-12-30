import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware';
import {
  AVATARS_UPLOAD_DIR,
  BANNERS_UPLOAD_DIR,
  ensureUploadDirectories,
} from './middlewares/upload.middleware';
import apiRoutes from './routes';
import { AppError, sendSuccess } from './utils/response';

const app = express();

// Wajib di belakang reverse proxy (Railway) agar express-rate-limit & secure cookie bekerja normal
app.set('trust proxy', 1);

// Pastikan direktori upload (termasuk saat mount Railway Volume baru) tersedia
ensureUploadDirectories();

// Parse daftar origin CORS dari FRONTEND_URL (dukung multi-origin dipisah koma & potong slash akhir)
const rawFrontendOrigins = process.env.FRONTEND_URL || 'http://localhost:5173';
const allowedOrigins = new Set(
  rawFrontendOrigins
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean)
);

// Keamanan HTTP headers (cross-origin resource policy agar gambar banners & avatars dapat dimuat frontend Vercel)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

// CORS terbatas ke allowedOrigins dengan dukungan cross-site httpOnly cookie
app.use(
  cors({
    origin: (origin, callback) => {
      // Izinkan request non-browser (health check Railway, curl, server-to-server)
      if (!origin) {
        callback(null, true);
        return;
      }
      const normalizedOrigin = origin.trim().replace(/\/+$/, '');
      if (allowedOrigins.has(normalizedOrigin)) {
        callback(null, true);
        return;
      }
      callback(new AppError(`Origin ${origin} tidak diizinkan oleh kebijakan CORS.`, 403));
    },
    credentials: true,
  })
);

app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Static route HANYA untuk aset publik banners & avatars (uploads/proofs wajib non-publik)
app.use('/uploads/banners', express.static(BANNERS_UPLOAD_DIR));
app.use('/uploads/avatars', express.static(AVATARS_UPLOAD_DIR));

app.get('/api/health', (_req, res) => {
  sendSuccess(res, 'EventFlow API berjalan dengan normal.', {
    status: 'ok',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api', apiRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
