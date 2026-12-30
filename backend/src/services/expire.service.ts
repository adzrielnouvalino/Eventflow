import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/db';

const DEFAULT_EXPIRE_INTERVAL_MS = 5 * 60 * 1000; // 5 menit

let isSweepRunning = false;

interface OverdueEventRow extends RowDataPacket {
  event_id: number;
}

interface OverdueRegIdRow extends RowDataPacket {
  id: number;
}

export interface ExpireSweepResult {
  expiredCount: number;
  affectedEventIds: number[];
}

/**
 * Mencari pendaftaran `pending` yang melewati `payment_deadline` DAN belum mengunggah bukti bayar
 * (`payment_proof_path IS NULL`), mengubah statusnya menjadi `expired`, serta mengembalikan
 * `events.registered_count` secara atomik dalam transaksi per event.
 */
export async function expireOverdueRegistrations(): Promise<ExpireSweepResult> {
  if (isSweepRunning) {
    return { expiredCount: 0, affectedEventIds: [] };
  }

  isSweepRunning = true;
  let totalExpired = 0;
  const affectedEventIds: number[] = [];

  try {
    const [eventRows] = await pool.execute<OverdueEventRow[]>(
      `SELECT DISTINCT event_id
       FROM registrations
       WHERE payment_status = 'pending'
         AND payment_proof_path IS NULL
         AND payment_deadline IS NOT NULL
         AND payment_deadline <= NOW()
       ORDER BY event_id ASC`
    );

    for (const row of eventRows) {
      const eventId = Number(row.event_id);
      const connection = await pool.getConnection();

      try {
        await connection.beginTransaction();

        // Kunci baris event terlebih dahulu agar konsisten dengan seluruh transaksi kuota lainnya
        await connection.execute<RowDataPacket[]>(
          'SELECT id, registered_count FROM events WHERE id = ? FOR UPDATE',
          [eventId]
        );

        const [overdueRows] = await connection.execute<OverdueRegIdRow[]>(
          `SELECT id
           FROM registrations
           WHERE event_id = ?
             AND payment_status = 'pending'
             AND payment_proof_path IS NULL
             AND payment_deadline IS NOT NULL
             AND payment_deadline <= NOW()
           FOR UPDATE`,
          [eventId]
        );

        if (overdueRows.length > 0) {
          const overdueIds = overdueRows.map((item) => Number(item.id));
          const placeholders = overdueIds.map(() => '?').join(', ');

          const [updateRegResult] = await connection.execute<ResultSetHeader>(
            `UPDATE registrations
             SET payment_status = 'expired'
             WHERE id IN (${placeholders})`,
            overdueIds
          );

          const expiredForEvent = updateRegResult.affectedRows;
          if (expiredForEvent > 0) {
            await connection.execute<ResultSetHeader>(
              'UPDATE events SET registered_count = GREATEST(0, CAST(registered_count AS SIGNED) - ?) WHERE id = ?',
              [expiredForEvent, eventId]
            );
            totalExpired += expiredForEvent;
            affectedEventIds.push(eventId);
          }
        }

        await connection.commit();
      } catch (err) {
        await connection.rollback();
        console.error(
          `[EventFlow Expire] Gagal memproses auto-expire untuk event_id=${eventId}:`,
          err
        );
      } finally {
        connection.release();
      }
    }

    if (totalExpired > 0) {
      console.info(
        `[EventFlow Expire] ${totalExpired} pendaftaran melewati batas 24 jam tanpa bukti bayar diubah ke expired (events: ${affectedEventIds.join(', ')}).`
      );
    }

    return { expiredCount: totalExpired, affectedEventIds };
  } finally {
    isSweepRunning = false;
  }
}

export function startExpireScheduler(
  intervalMs = DEFAULT_EXPIRE_INTERVAL_MS
): NodeJS.Timeout {
  const runSweep = (): void => {
    void expireOverdueRegistrations().catch((err: unknown) => {
      console.error('[EventFlow Expire] Error saat menjalankan sweep berkala:', err);
    });
  };

  // Sweep awal saat server mulai berjalan
  runSweep();

  const timer = setInterval(runSweep, intervalMs);
  timer.unref();
  return timer;
}
