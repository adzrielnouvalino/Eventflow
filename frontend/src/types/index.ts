export type UserRole = 'admin' | 'participant';

export type EventStatus = 'draft' | 'open' | 'closed';

export type PaymentStatus =
  | 'free'
  | 'pending'
  | 'verified'
  | 'rejected'
  | 'cancelled'
  | 'expired';

export type EventFilterType = 'all' | 'free' | 'paid' | 'upcoming';

export type AttendanceFilterType = 'all' | 'checked_in' | 'not_checked_in';

/**
 * Profil pengguna aman (PublicUser) dari REST API backend
 */
export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  institution: string;
  avatar_url: string | null;
  created_at: string;
}

/**
 * Tabel `events`
 */
export interface Event {
  id: number;
  title: string;
  slug: string;
  description: string;
  event_date: string;
  location: string;
  quota: number;
  price: number;
  banner_url: string;
  status: EventStatus;
  created_at: string;
}

/**
 * Tabel `registrations` (cocok 100% dengan RegistrationDTO backend)
 */
export interface Registration {
  id: number;
  user_id: number;
  event_id: number;
  ticket_code: string | null;
  payment_status: PaymentStatus;
  payment_proof_path: string | null;
  payment_deadline: string | null;
  created_at: string;
  verified_by?: number | null;
  verified_at?: string | null;
  rejection_reason?: string | null;
}

/**
 * Tabel `attendances`
 */
export interface Attendance {
  id: number;
  registration_id: number;
  checked_in_at: string;
  checked_in_by: number;
}

/**
 * Tipe hasil join/komputasi REST API
 */
export interface EventWithQuota extends Event {
  registered_count: number;
  remaining_quota: number;
}

export interface RegistrationWithDetails extends Registration {
  event: EventWithQuota;
  attendance: Attendance | null;
}

/**
 * DTO khusus Admin Dashboard & Manajemen (cocok 100% dengan backend/src/types/models.ts)
 */
export interface AdminDashboardStats {
  total_events_count: number;
  active_events_count: number;
  draft_events_count: number;
  closed_events_count: number;
  total_registered_participants: number;
  pending_verifications_count: number;
  checked_in_count: number;
  eligible_checkin_count: number;
  attendance_rate: number;
  total_revenue: number;
}

export interface EventOccupancyItem {
  event_id: number;
  title: string;
  slug: string;
  status: EventStatus;
  event_date: string;
  quota: number;
  registered_count: number;
  remaining_quota: number;
  occupancy_rate: number;
  active_ticket_count: number;
  pending_count: number;
  checked_in_count: number;
  revenue: number;
}

export interface AdminRegistrationItem extends Registration {
  user: Pick<User, 'id' | 'name' | 'email' | 'institution'>;
  event: EventWithQuota;
  attendance: Attendance | null;
  verifier_name: string | null;
}

export interface AdminDashboardSummary {
  stats: AdminDashboardStats;
  event_occupancy: EventOccupancyItem[];
  recentRegistrations: AdminRegistrationItem[];
}

export interface EventUpsertPayload {
  title: string;
  slug: string;
  description: string;
  event_date: string;
  location: string;
  quota: number;
  price: number;
  banner_url: string;
  banner_file?: File | null;
  status: EventStatus;
}

export type QrCheckInOutcome = 'success' | 'duplicate' | 'invalid';

export type QrCheckInReason =
  | 'not_found'
  | 'wrong_event'
  | 'pending'
  | 'rejected'
  | 'cancelled'
  | 'expired';

export interface QrCheckInResult {
  outcome: QrCheckInOutcome;
  ticket_code: string;
  message: string;
  reason?: QrCheckInReason;
  registration?: AdminRegistrationItem;
  attendance?: Attendance;
  previousAttendance?: Attendance & { checked_in_by_name: string };
}

export interface AttendanceHistoryItem extends Attendance {
  ticket_code: string;
  participant_name: string;
  participant_email: string;
  participant_institution: string;
  event_id: number;
  event_title: string;
  payment_status: PaymentStatus;
  checked_in_by_name: string;
}

export interface ProfileStats {
  registered_events_count: number;
  attended_events_count: number;
  pending_payments_count: number;
}

export interface ProfileSummary {
  profile: User;
  stats: ProfileStats;
  recent_activities: RegistrationWithDetails[];
}

export interface UserAttendanceItem {
  attendance_id: number;
  registration_id: number;
  checked_in_at: string;
  ticket_code: string;
  event_id: number;
  event_title: string;
  event_slug: string;
  event_date: string;
  event_location: string;
  event_banner_url: string;
  event_price: number;
  payment_status: PaymentStatus;
}

export interface BookmarkedEvent extends EventWithQuota {
  bookmarked_at: string;
}
