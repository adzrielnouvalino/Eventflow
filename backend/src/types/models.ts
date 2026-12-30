import type { RowDataPacket } from 'mysql2/promise';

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

export type QrCheckInOutcome = 'success' | 'duplicate' | 'invalid';

export type QrCheckInReason =
  | 'not_found'
  | 'wrong_event'
  | 'pending'
  | 'rejected'
  | 'cancelled'
  | 'expired';

export interface UserRow extends RowDataPacket {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: UserRole;
  institution: string;
  avatar_url: string | null;
  reset_token: string | null;
  reset_token_expires: Date | string | null;
  created_at: Date | string;
}

export interface PublicUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  institution: string;
  avatar_url: string | null;
  created_at: string;
}

export interface EventRow extends RowDataPacket {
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
}

export interface EventWithQuotaRow extends EventRow {
  remaining_quota: number | string;
}

export interface EventDTO {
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

export interface EventWithQuota extends EventDTO {
  registered_count: number;
  remaining_quota: number;
}

export interface RegistrationRow extends RowDataPacket {
  id: number;
  user_id: number;
  event_id: number;
  ticket_code: string | null;
  payment_status: PaymentStatus;
  payment_proof_path: string | null;
  payment_deadline: Date | string | null;
  verified_by: number | null;
  verified_at: Date | string | null;
  rejection_reason: string | null;
  created_at: Date | string;
}

export interface AttendanceRow extends RowDataPacket {
  id: number;
  registration_id: number;
  checked_in_at: Date | string;
  checked_in_by: number;
}

export interface AttendanceDTO {
  id: number;
  registration_id: number;
  checked_in_at: string;
  checked_in_by: number;
}

export interface PreviousAttendanceDTO extends AttendanceDTO {
  checked_in_by_name: string;
}

export interface RegistrationDTO {
  id: number;
  user_id: number;
  event_id: number;
  ticket_code: string | null;
  payment_status: PaymentStatus;
  payment_proof_path: string | null;
  payment_deadline: string | null;
  created_at: string;
  verified_by: number | null;
  verified_at: string | null;
  rejection_reason: string | null;
}

export interface RegistrationWithDetails extends RegistrationDTO {
  event: EventWithQuota;
  attendance: AttendanceDTO | null;
}

export interface AdminRegistrationItem extends RegistrationDTO {
  user: Pick<PublicUser, 'id' | 'name' | 'email' | 'institution'>;
  event: EventWithQuota;
  attendance: AttendanceDTO | null;
  verifier_name: string | null;
}

export interface QrCheckInResultData {
  outcome: QrCheckInOutcome;
  ticket_code: string;
  reason?: QrCheckInReason;
  registration?: AdminRegistrationItem;
  attendance?: AttendanceDTO;
  previousAttendance?: PreviousAttendanceDTO;
}

export interface AttendanceHistoryItem extends AttendanceDTO {
  ticket_code: string;
  participant_name: string;
  participant_email: string;
  participant_institution: string;
  event_id: number;
  event_title: string;
  payment_status: PaymentStatus;
  checked_in_by_name: string;
}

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

export interface AdminDashboardSummary {
  stats: AdminDashboardStats;
  event_occupancy: EventOccupancyItem[];
  recentRegistrations: AdminRegistrationItem[];
}

export interface ProfileStatsDTO {
  registered_events_count: number;
  attended_events_count: number;
  pending_payments_count: number;
}

export interface ProfileSummaryDTO {
  profile: PublicUser;
  stats: ProfileStatsDTO;
  recent_activities: RegistrationWithDetails[];
}

export interface UserAttendanceHistoryItem {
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

export interface JwtPayloadData {
  userId: number;
  role: UserRole;
}
