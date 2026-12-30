import crypto from 'crypto';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { AppError } from './response';

/**
 * Menghasilkan kode tiket kriptografis anti-enumeration (48-bit random hex).
 * Format: EF-<YEAR>-XXXX-XXXX-XXXX
 */
export function generateTicketCode(): string {
  const year = new Date().getFullYear();
  const hex = crypto.randomBytes(6).toString('hex').toUpperCase();
  return `EF-${year}-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`;
}

/**
 * Menghasilkan kode tiket unik yang diverifikasi tidak bertabrakan di tabel `registrations`
 * dalam koneksi transaksi aktif.
 */
export async function generateUniqueTicketCode(
  connection: PoolConnection,
  maxAttempts = 5
): Promise<string> {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const candidate = generateTicketCode();
    const [existing] = await connection.execute<RowDataPacket[]>(
      'SELECT id FROM registrations WHERE ticket_code = ? LIMIT 1',
      [candidate]
    );
    if (existing.length === 0) {
      return candidate;
    }
  }
  throw new AppError('Gagal menghasilkan kode tiket unik. Silakan coba lagi.', 500);
}
