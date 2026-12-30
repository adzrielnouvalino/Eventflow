import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/db';
import {
  BANNER_PUBLIC_PREFIX,
  removeLocalBannerByUrl,
  removeLocalProofFile,
} from '../middlewares/upload.middleware';
import type {
  EventFilterType,
  EventStatus,
  EventWithQuota,
  EventWithQuotaRow,
} from '../types/models';
import { AppError, toIsoString } from '../utils/response';
import { slugifyTitle } from '../utils/slug';

const VALID_EVENT_STATUSES: ReadonlySet<EventStatus> = new Set(['draft', 'open', 'closed']);
const VALID_PUBLIC_FILTERS: ReadonlySet<EventFilterType> = new Set([
  'all',
  'upcoming',
  'free',
  'paid',
]);

const EVENT_WITH_QUOTA_BASE_SELECT = `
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
    GREATEST(0, CAST(e.quota AS SIGNED) - CAST(e.registered_count AS SIGNED)) AS remaining_quota
  FROM events e
`;

function mapEventWithQuota(row: EventWithQuotaRow): EventWithQuota {
  const quota = Number(row.quota);
  const registeredCount = Number(row.registered_count);
  const remainingQuota = Math.max(0, Number(row.remaining_quota));

  return {
    id: Number(row.id),
    title: row.title,
    slug: row.slug,
    description: row.description,
    event_date: toIsoString(row.event_date),
    location: row.location,
    quota,
    price: Number(row.price),
    banner_url: row.banner_url,
    status: row.status,
    created_at: toIsoString(row.created_at),
    registered_count: registeredCount,
    remaining_quota: remainingQuota,
  };
}

export interface GetPublicEventsParams {
  search?: string;
  filter?: string;
}

export interface GetAdminEventsParams {
  search?: string;
  status?: string;
}

export interface RawEventPayload {
  title?: unknown;
  slug?: unknown;
  description?: unknown;
  event_date?: unknown;
  location?: unknown;
  quota?: unknown;
  price?: unknown;
  banner_url?: unknown;
  status?: unknown;
}

interface ValidatedEventPayload {
  title: string;
  slug: string;
  description: string;
  eventDate: Date;
  location: string;
  quota: number;
  price: number;
  bannerUrl: string;
  status: EventStatus;
}

function parseEventPayload(
  raw: RawEventPayload,
  options: {
    uploadedFilename?: string;
    fallbackBannerUrl?: string;
    defaultStatus?: EventStatus;
  } = {}
): ValidatedEventPayload {
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const rawSlug = typeof raw.slug === 'string' ? raw.slug.trim() : '';
  const slug = slugifyTitle(rawSlug || title);
  const description = typeof raw.description === 'string' ? raw.description.trim() : '';
  const location = typeof raw.location === 'string' ? raw.location.trim() : '';
  const eventDateRaw = typeof raw.event_date === 'string' ? raw.event_date.trim() : '';
  const quota = Number(raw.quota);
  const price = raw.price === undefined || raw.price === '' ? 0 : Number(raw.price);
  const rawStatus =
    typeof raw.status === 'string' && raw.status.trim() !== ''
      ? raw.status.trim()
      : options.defaultStatus ?? 'draft';

  if (title.length < 4 || title.length > 200) {
    throw new AppError('Judul event minimal 4 karakter dan maksimal 200 karakter.', 400);
  }
  if (!slug || slug.length > 220) {
    throw new AppError('Slug URL event tidak valid atau terlalu panjang.', 400);
  }
  if (description.length < 10) {
    throw new AppError('Deskripsi event minimal 10 karakter.', 400);
  }
  if (!eventDateRaw) {
    throw new AppError('Tanggal dan jam pelaksanaan event wajib diisi.', 400);
  }

  const eventDate = new Date(eventDateRaw);
  if (Number.isNaN(eventDate.getTime())) {
    throw new AppError('Format tanggal dan jam pelaksanaan event tidak valid.', 400);
  }

  if (location.length < 3 || location.length > 255) {
    throw new AppError('Lokasi atau media pelaksanaan minimal 3 karakter.', 400);
  }
  if (!Number.isInteger(quota) || quota < 1) {
    throw new AppError('Kuota peserta harus berupa bilangan bulat minimal 1.', 400);
  }
  if (!Number.isFinite(price) || price < 0) {
    throw new AppError('Harga tiket tidak boleh bernilai negatif.', 400);
  }
  if (!VALID_EVENT_STATUSES.has(rawStatus as EventStatus)) {
    throw new AppError('Status event harus berupa draft, open, atau closed.', 400);
  }

  let bannerUrl: string;
  if (options.uploadedFilename) {
    bannerUrl = `${BANNER_PUBLIC_PREFIX}${options.uploadedFilename}`;
  } else if (typeof raw.banner_url === 'string') {
    bannerUrl = raw.banner_url.trim();
  } else {
    bannerUrl = options.fallbackBannerUrl ?? '';
  }

  if (bannerUrl.length > 500) {
    throw new AppError('URL banner maksimal 500 karakter.', 400);
  }

  return {
    title,
    slug,
    description,
    eventDate,
    location,
    quota,
    price: Math.round(price),
    bannerUrl,
    status: rawStatus as EventStatus,
  };
}

export async function getEventWithQuotaById(eventId: number): Promise<EventWithQuota | null> {
  const [rows] = await pool.execute<EventWithQuotaRow[]>(
    `${EVENT_WITH_QUOTA_BASE_SELECT} WHERE e.id = ? LIMIT 1`,
    [eventId]
  );

  if (rows.length === 0) return null;
  return mapEventWithQuota(rows[0]);
}

export async function getPublicEvents(
  params: GetPublicEventsParams = {}
): Promise<EventWithQuota[]> {
  const search = (params.search ?? '').trim();
  const filter = (params.filter ?? 'all').trim().toLowerCase();

  if (!VALID_PUBLIC_FILTERS.has(filter as EventFilterType)) {
    throw new AppError('Filter tidak valid. Gunakan: all, upcoming, free, atau paid.', 400);
  }

  const conditions: string[] = ["e.status = 'open'"];
  const values: (string | number)[] = [];

  if (search) {
    const likePattern = `%${search}%`;
    conditions.push('(e.title LIKE ? OR e.location LIKE ?)');
    values.push(likePattern, likePattern);
  }

  if (filter === 'upcoming') {
    conditions.push('e.event_date > NOW()');
  } else if (filter === 'free') {
    conditions.push('e.price = 0');
  } else if (filter === 'paid') {
    conditions.push('e.price > 0');
  }

  const sql = `
    ${EVENT_WITH_QUOTA_BASE_SELECT}
    WHERE ${conditions.join(' AND ')}
    ORDER BY (e.event_date > NOW()) DESC, e.event_date ASC, e.id DESC
  `;

  const [rows] = await pool.execute<EventWithQuotaRow[]>(sql, values);
  return rows.map(mapEventWithQuota);
}

export async function getAdminEvents(
  params: GetAdminEventsParams = {}
): Promise<EventWithQuota[]> {
  const search = (params.search ?? '').trim();
  const status = (params.status ?? 'all').trim().toLowerCase();

  const conditions: string[] = [];
  const values: string[] = [];

  if (status !== 'all') {
    if (!VALID_EVENT_STATUSES.has(status as EventStatus)) {
      throw new AppError('Filter status tidak valid. Gunakan: all, draft, open, atau closed.', 400);
    }
    conditions.push('e.status = ?');
    values.push(status);
  }

  if (search) {
    const likePattern = `%${search}%`;
    conditions.push('(e.title LIKE ? OR e.slug LIKE ? OR e.location LIKE ?)');
    values.push(likePattern, likePattern, likePattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    ${EVENT_WITH_QUOTA_BASE_SELECT}
    ${whereClause}
    ORDER BY e.created_at DESC, e.id DESC
  `;

  const [rows] = await pool.execute<EventWithQuotaRow[]>(sql, values);
  return rows.map(mapEventWithQuota);
}

export async function getPublicEventBySlug(slug: string): Promise<EventWithQuota> {
  const cleanSlug = slug.trim();
  if (!cleanSlug) {
    throw new AppError('Slug event wajib diisi.', 400);
  }

  const [rows] = await pool.execute<EventWithQuotaRow[]>(
    `${EVENT_WITH_QUOTA_BASE_SELECT} WHERE e.slug = ? AND e.status <> 'draft' LIMIT 1`,
    [cleanSlug]
  );

  if (rows.length === 0) {
    throw new AppError('Event tidak ditemukan.', 404);
  }

  return mapEventWithQuota(rows[0]);
}

export async function createEvent(
  raw: RawEventPayload,
  uploadedFile?: Express.Multer.File
): Promise<EventWithQuota> {
  const payload = parseEventPayload(raw, {
    uploadedFilename: uploadedFile?.filename,
    defaultStatus: 'draft',
  });

  const [slugRows] = await pool.execute<RowDataPacket[]>(
    'SELECT id FROM events WHERE slug = ? LIMIT 1',
    [payload.slug]
  );

  if (slugRows.length > 0) {
    throw new AppError(
      `Slug "${payload.slug}" sudah dipakai oleh event lain. Gunakan slug unik.`,
      409
    );
  }

  const [insertResult] = await pool.execute<ResultSetHeader>(
    `INSERT INTO events (title, slug, description, event_date, location, quota, registered_count, price, banner_url, status)
     VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    [
      payload.title,
      payload.slug,
      payload.description,
      payload.eventDate,
      payload.location,
      payload.quota,
      payload.price,
      payload.bannerUrl,
      payload.status,
    ]
  );

  const created = await getEventWithQuotaById(insertResult.insertId);
  if (!created) {
    throw new AppError('Gagal memuat event yang baru dibuat.', 500);
  }

  return created;
}

export async function updateEvent(
  eventId: number,
  raw: RawEventPayload,
  uploadedFile?: Express.Multer.File
): Promise<EventWithQuota> {
  const connection = await pool.getConnection();
  let previousBannerUrl = '';
  let nextBannerUrl = '';

  try {
    await connection.beginTransaction();

    const [eventRows] = await connection.execute<EventWithQuotaRow[]>(
      `SELECT id, banner_url, status, registered_count
       FROM events
       WHERE id = ?
       FOR UPDATE`,
      [eventId]
    );

    if (eventRows.length === 0) {
      throw new AppError('Data event tidak ditemukan.', 404);
    }

    const lockedEvent = eventRows[0];
    previousBannerUrl = lockedEvent.banner_url;

    const payload = parseEventPayload(raw, {
      uploadedFilename: uploadedFile?.filename,
      fallbackBannerUrl: lockedEvent.banner_url,
      defaultStatus: lockedEvent.status,
    });
    nextBannerUrl = payload.bannerUrl;

    const [slugRows] = await connection.execute<RowDataPacket[]>(
      'SELECT id FROM events WHERE slug = ? AND id <> ? LIMIT 1',
      [payload.slug, eventId]
    );

    if (slugRows.length > 0) {
      throw new AppError(`Slug "${payload.slug}" sudah digunakan oleh event lain.`, 409);
    }

    const currentRegistered = Number(lockedEvent.registered_count);
    if (payload.quota < currentRegistered) {
      throw new AppError(
        `Kuota tidak boleh lebih kecil dari jumlah kursi aktif terisi saat ini (${currentRegistered} peserta).`,
        400
      );
    }

    await connection.execute<ResultSetHeader>(
      `UPDATE events
       SET title = ?, slug = ?, description = ?, event_date = ?, location = ?, quota = ?, price = ?, banner_url = ?, status = ?
       WHERE id = ?`,
      [
        payload.title,
        payload.slug,
        payload.description,
        payload.eventDate,
        payload.location,
        payload.quota,
        payload.price,
        payload.bannerUrl,
        payload.status,
        eventId,
      ]
    );

    await connection.commit();
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }

  if (previousBannerUrl && previousBannerUrl !== nextBannerUrl) {
    removeLocalBannerByUrl(previousBannerUrl);
  }

  const updated = await getEventWithQuotaById(eventId);
  if (!updated) {
    throw new AppError('Gagal memuat pembaruan data event.', 500);
  }

  return updated;
}

export async function updateEventStatus(
  eventId: number,
  rawStatus: unknown
): Promise<EventWithQuota> {
  const status = typeof rawStatus === 'string' ? rawStatus.trim() : '';
  if (!VALID_EVENT_STATUSES.has(status as EventStatus)) {
    throw new AppError('Status event harus berupa draft, open, atau closed.', 400);
  }

  const existing = await getEventWithQuotaById(eventId);
  if (!existing) {
    throw new AppError('Data event tidak ditemukan.', 404);
  }

  await pool.execute<ResultSetHeader>('UPDATE events SET status = ? WHERE id = ?', [
    status,
    eventId,
  ]);

  const updated = await getEventWithQuotaById(eventId);
  if (!updated) {
    throw new AppError('Gagal memuat pembaruan status event.', 500);
  }

  return updated;
}

export async function deleteEvent(eventId: number): Promise<void> {
  const existing = await getEventWithQuotaById(eventId);
  if (!existing) {
    throw new AppError('Data event tidak ditemukan.', 404);
  }

  const [proofRows] = await pool.execute<RowDataPacket[]>(
    'SELECT payment_proof_path FROM registrations WHERE event_id = ? AND payment_proof_path IS NOT NULL',
    [eventId]
  );

  await pool.execute<ResultSetHeader>('DELETE FROM events WHERE id = ?', [eventId]);

  if (existing.banner_url) {
    removeLocalBannerByUrl(existing.banner_url);
  }

  for (const row of proofRows) {
    if (typeof row.payment_proof_path === 'string') {
      removeLocalProofFile(row.payment_proof_path);
    }
  }
}
