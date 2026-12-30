import 'dotenv/config';
import app from './app';
import { pool, testDatabaseConnection } from './config/db';
import { getJwtSecret } from './middlewares/auth.middleware';
import { ensureUploadDirectories } from './middlewares/upload.middleware';
import { startExpireScheduler } from './services/expire.service';

const port = Number(process.env.PORT ?? 5000);
const resolvedPort = Number.isFinite(port) && port > 0 ? port : 5000;

async function startServer(): Promise<void> {
  // Pastikan seluruh direktori upload tersedia sebelum melayani trafik (penting untuk Railway Volume)
  ensureUploadDirectories();

  // Validasi konfigurasi kritis sebelum server mulai menerima trafik
  getJwtSecret();
  await testDatabaseConnection();
  console.info('[EventFlow] Koneksi database MySQL berhasil.');

  const expireTimer = startExpireScheduler();
  console.info('[EventFlow] Scheduler auto-expire pembayaran 24 jam aktif (interval 5 menit).');

  const server = app.listen(resolvedPort, () => {
    console.info(
      `[EventFlow] Server berjalan di http://localhost:${resolvedPort} (mode: ${process.env.NODE_ENV ?? 'development'})`
    );
  });

  const gracefulShutdown = async (signal: string): Promise<void> => {
    console.info(`[EventFlow] Menerima sinyal ${signal}, menutup server...`);
    clearInterval(expireTimer);
    server.close(async () => {
      try {
        await pool.end();
        console.info('[EventFlow] Koneksi pool MySQL ditutup dengan aman.');
      } finally {
        process.exit(0);
      }
    });
  };

  process.on('SIGINT', () => {
    void gracefulShutdown('SIGINT');
  });
  process.on('SIGTERM', () => {
    void gracefulShutdown('SIGTERM');
  });
}

void startServer().catch((err: unknown) => {
  console.error('[EventFlow] Gagal menjalankan server:', err);
  process.exit(1);
});
