import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/db';
import type { BookmarkedEvent, EventStatus } from '../types/models';
import { AppError, toIsoString } from '../utils/response';

interface BookmarkedEventRow extends RowDataPacket {
  id: number;
  title: string;
  slug: string;
  description: string;
  event_date: Date | string;
  location: string;
  quota: number;
  registered_count: number;
  price: number;
  banner_url: string;
  status: EventStatus;
  created_at: Date | string;
  remaining_quota: number | string;
  bookmarked_at: Date | string;
}

const BOOKMARKED_EVENTS_SELECT = `
  SELECT
    e.id,
    e.title,
    e.slug,
    e.description,
    e.event_date,
    e.location,
    e.quota,
    e.registered_count,
    e.price,
    e.banner_url,
    e.status,
    e.created_at,
    GREATEST(0, CAST(e.quota AS SIGNED) - CAST(e.registered_count AS SIGNED)) AS remaining_quota,
    b.created_at AS bookmarked_at
  FROM event_bookmarks b
  INNER JOIN events e ON e.id = b.event_id
`;

function mapBookmarkedEvent(row: BookmarkedEventRow): BookmarkedEvent {
  return {
    id: Number(row.id),
    title: row.title,
    slug: row.slug,
    description: row.description,
    event_date: toIsoString(row.event_date),
    location: row.location,
    quota: Number(row.quota),
    registered_count: Number(row.registered_count),
    remaining_quota: Math.max(0, Number(row.remaining_quota)),
    price: Number(row.price),
    banner_url: row.banner_url,
    status: row.status,
    created_at: toIsoString(row.created_at),
    bookmarked_at: toIsoString(row.bookmarked_at),
  };
}

export async function getUserBookmarks(userId: number): Promise<BookmarkedEvent[]> {
  const [rows] = await pool.execute<BookmarkedEventRow[]>(
    `${BOOKMARKED_EVENTS_SELECT}
     WHERE b.user_id = ? AND e.status <> 'draft'
     ORDER BY b.created_at DESC, b.id DESC`,
    [userId]
  );

  return rows.map(mapBookmarkedEvent);
}

export async function addBookmark(userId: number, eventId: number): Promise<BookmarkedEvent> {
  const [eventRows] = await pool.execute<RowDataPacket[]>(
    "SELECT id FROM events WHERE id = ? AND status <> 'draft' LIMIT 1",
    [eventId]
  );

  if (eventRows.length === 0) {
    throw new AppError('Event tidak ditemukan atau belum dipublikasikan.', 404);
  }

  await pool.execute<ResultSetHeader>(
    'INSERT IGNORE INTO event_bookmarks (user_id, event_id) VALUES (?, ?)',
    [userId, eventId]
  );

  const [rows] = await pool.execute<BookmarkedEventRow[]>(
    `${BOOKMARKED_EVENTS_SELECT}
     WHERE b.user_id = ? AND b.event_id = ?
     LIMIT 1`,
    [userId, eventId]
  );

  if (rows.length === 0) {
    throw new AppError('Gagal memuat data bookmark event.', 500);
  }

  return mapBookmarkedEvent(rows[0]);
}

export async function removeBookmark(userId: number, eventId: number): Promise<void> {
  await pool.execute<ResultSetHeader>(
    'DELETE FROM event_bookmarks WHERE user_id = ? AND event_id = ?',
    [userId, eventId]
  );
}
