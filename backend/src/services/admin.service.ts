import type { RowDataPacket } from 'mysql2/promise';
import { pool } from '../config/db';
import type {
  AdminDashboardSummary,
  EventOccupancyItem,
  EventStatus,
} from '../types/models';
import { toIsoString } from '../utils/response';
import {
  ADMIN_REGISTRATION_SELECT,
  mapAdminRegistrationItem,
  type HydratedAdminRegistrationRow,
} from './registration.service';

interface EventAggRow extends RowDataPacket {
  total_events_count: number | string;
  active_events_count: number | string;
  draft_events_count: number | string;
  closed_events_count: number | string;
}

interface RegistrationAggRow extends RowDataPacket {
  total_registered_participants: number | string;
  pending_verifications_count: number | string;
  eligible_checkin_count: number | string;
  checked_in_count: number | string;
  total_revenue: number | string;
}

interface EventOccupancyRow extends RowDataPacket {
  event_id: number;
  title: string;
  slug: string;
  status: EventStatus;
  event_date: Date | string;
  quota: number;
  registered_count: number;
  remaining_quota: number | string;
  active_ticket_count: number | string;
  pending_count: number | string;
  checked_in_count: number | string;
  revenue: number | string;
}

export async function getAdminDashboardSummary(): Promise<AdminDashboardSummary> {
  // 4 query SQL agregat paralel (konstan O(1), bebas N+1, kompatibel ONLY_FULL_GROUP_BY)
  const [eventAggResult, regAggResult, occupancyResult, recentRegResult] = await Promise.all([
    pool.execute<EventAggRow[]>(
      `SELECT
         COUNT(*) AS total_events_count,
         COALESCE(SUM(status = 'open'), 0) AS active_events_count,
         COALESCE(SUM(status = 'draft'), 0) AS draft_events_count,
         COALESCE(SUM(status = 'closed'), 0) AS closed_events_count
       FROM events`
    ),
    pool.execute<RegistrationAggRow[]>(
      `SELECT
         COALESCE(SUM(r.payment_status IN ('free', 'pending', 'verified')), 0) AS total_registered_participants,
         COALESCE(SUM(r.payment_status = 'pending'), 0) AS pending_verifications_count,
         COALESCE(SUM(r.payment_status IN ('free', 'verified')), 0) AS eligible_checkin_count,
         COALESCE(SUM(r.payment_status IN ('free', 'pending', 'verified') AND a.id IS NOT NULL), 0) AS checked_in_count,
         COALESCE(SUM(CASE WHEN r.payment_status = 'verified' THEN e.price ELSE 0 END), 0) AS total_revenue
       FROM registrations r
       INNER JOIN events e ON e.id = r.event_id
       LEFT JOIN attendances a ON a.registration_id = r.id`
    ),
    pool.execute<EventOccupancyRow[]>(
      `SELECT
         e.id AS event_id,
         e.title,
         e.slug,
         e.status,
         e.event_date,
         e.quota,
         e.registered_count,
         GREATEST(0, CAST(e.quota AS SIGNED) - CAST(e.registered_count AS SIGNED)) AS remaining_quota,
         COALESCE(SUM(r.payment_status IN ('free', 'verified')), 0) AS active_ticket_count,
         COALESCE(SUM(r.payment_status = 'pending'), 0) AS pending_count,
         COALESCE(SUM(a.id IS NOT NULL), 0) AS checked_in_count,
         COALESCE(SUM(CASE WHEN r.payment_status = 'verified' THEN e.price ELSE 0 END), 0) AS revenue
       FROM events e
       LEFT JOIN registrations r ON r.event_id = e.id
       LEFT JOIN attendances a ON a.registration_id = r.id
       GROUP BY
         e.id,
         e.title,
         e.slug,
         e.status,
         e.event_date,
         e.quota,
         e.registered_count
       ORDER BY (e.status = 'open') DESC, e.event_date ASC, e.id DESC`
    ),
    pool.execute<HydratedAdminRegistrationRow[]>(
      `${ADMIN_REGISTRATION_SELECT}
       ORDER BY r.created_at DESC, r.id DESC
       LIMIT 7`
    ),
  ]);

  const eventAgg = eventAggResult[0][0];
  const regAgg = regAggResult[0][0];
  const occupancyRows = occupancyResult[0];
  const recentRows = recentRegResult[0];

  const totalRegistered = Number(regAgg?.total_registered_participants ?? 0);
  const checkedInCount = Number(regAgg?.checked_in_count ?? 0);
  const attendanceRate =
    totalRegistered > 0 ? Number(((checkedInCount / totalRegistered) * 100).toFixed(1)) : 0;

  const eventOccupancy: EventOccupancyItem[] = occupancyRows.map((row) => {
    const quota = Number(row.quota);
    const registeredCount = Number(row.registered_count);
    const occupancyRate =
      quota > 0 ? Number(Math.min(100, (registeredCount / quota) * 100).toFixed(1)) : 0;

    return {
      event_id: Number(row.event_id),
      title: row.title,
      slug: row.slug,
      status: row.status,
      event_date: toIsoString(row.event_date),
      quota,
      registered_count: registeredCount,
      remaining_quota: Math.max(0, Number(row.remaining_quota)),
      occupancy_rate: occupancyRate,
      active_ticket_count: Number(row.active_ticket_count),
      pending_count: Number(row.pending_count),
      checked_in_count: Number(row.checked_in_count),
      revenue: Number(row.revenue),
    };
  });

  return {
    stats: {
      total_events_count: Number(eventAgg?.total_events_count ?? 0),
      active_events_count: Number(eventAgg?.active_events_count ?? 0),
      draft_events_count: Number(eventAgg?.draft_events_count ?? 0),
      closed_events_count: Number(eventAgg?.closed_events_count ?? 0),
      total_registered_participants: totalRegistered,
      pending_verifications_count: Number(regAgg?.pending_verifications_count ?? 0),
      checked_in_count: checkedInCount,
      eligible_checkin_count: Number(regAgg?.eligible_checkin_count ?? 0),
      attendance_rate: attendanceRate,
      total_revenue: Number(regAgg?.total_revenue ?? 0),
    },
    event_occupancy: eventOccupancy,
    recentRegistrations: recentRows.map(mapAdminRegistrationItem),
  };
}
