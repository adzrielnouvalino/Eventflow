import type {
  AdminDashboardSummary,
  AdminRegistrationItem,
  AttendanceFilterType,
  AttendanceHistoryItem,
  EventStatus,
  EventUpsertPayload,
  EventWithQuota,
  PaymentStatus,
  QrCheckInResult,
} from '../types';
import { ApiError, apiFetchBlob, apiRequest, apiRequestEnvelope } from './api';
import { eventService, type AdminEventFilterParams } from './eventService';

export type { AdminEventFilterParams };

export interface AdminRegistrationFilterParams {
  eventId?: number | 'all';
  status?: 'all' | PaymentStatus;
  attendanceStatus?: AttendanceFilterType;
  search?: string;
}

function buildRegistrationFilterQuery(params: AdminRegistrationFilterParams = {}): string {
  const query = new URLSearchParams();

  if (params.eventId !== undefined && params.eventId !== 'all') {
    query.set('event_id', String(params.eventId));
  }
  if (params.status && params.status !== 'all') {
    query.set('payment_status', params.status);
  }
  if (params.attendanceStatus && params.attendanceStatus !== 'all') {
    query.set('attendance_status', params.attendanceStatus);
  }
  if (params.search?.trim()) {
    query.set('search', params.search.trim());
  }

  return query.toString();
}

export const adminService = {
  async getDashboardSummary(): Promise<AdminDashboardSummary> {
    return apiRequest<AdminDashboardSummary>('/api/admin/dashboard');
  },

  async getPendingRegistrationsCount(): Promise<number> {
    try {
      const summary = await adminService.getDashboardSummary();
      return summary.stats.pending_verifications_count;
    } catch {
      return 0;
    }
  },

  async getAdminEvents(params: AdminEventFilterParams = {}): Promise<EventWithQuota[]> {
    return eventService.getAdminEvents(params);
  },

  async createEvent(payload: EventUpsertPayload): Promise<EventWithQuota> {
    return eventService.createEvent(payload);
  },

  async updateEvent(eventId: number, payload: EventUpsertPayload): Promise<EventWithQuota> {
    return eventService.updateEvent(eventId, payload);
  },

  async updateEventStatus(eventId: number, status: EventStatus): Promise<EventWithQuota> {
    return eventService.updateEventStatus(eventId, status);
  },

  async deleteEvent(eventId: number): Promise<void> {
    return eventService.deleteEvent(eventId);
  },

  async getAdminRegistrations(
    params: AdminRegistrationFilterParams = {}
  ): Promise<AdminRegistrationItem[]> {
    const qs = buildRegistrationFilterQuery(params);
    return apiRequest<AdminRegistrationItem[]>(`/api/registrations${qs ? `?${qs}` : ''}`);
  },

  async approveRegistration(registrationId: number): Promise<AdminRegistrationItem> {
    return apiRequest<AdminRegistrationItem>(`/api/registrations/${registrationId}/approve`, {
      method: 'PATCH',
    });
  },

  async rejectRegistration(
    registrationId: number,
    reason?: string
  ): Promise<AdminRegistrationItem> {
    return apiRequest<AdminRegistrationItem>(`/api/registrations/${registrationId}/reject`, {
      method: 'PATCH',
      body: {
        rejection_reason: reason?.trim() ? reason.trim() : null,
      },
    });
  },

  async scanTicketCheckIn(
    rawTicketCode: string,
    eventId?: number
  ): Promise<QrCheckInResult> {
    const normalizedCode = rawTicketCode.trim().toUpperCase();
    if (!normalizedCode) {
      throw new Error('Masukkan atau pindai kode tiket terlebih dahulu.');
    }

    try {
      const envelope = await apiRequestEnvelope<Omit<QrCheckInResult, 'message'>>(
        '/api/attendances/check-in',
        {
          method: 'POST',
          body: {
            ticket_code: normalizedCode,
            ...(eventId !== undefined ? { event_id: eventId } : {}),
          },
        }
      );

      return {
        ...envelope.data,
        message: envelope.message,
      };
    } catch (err) {
      // Backend mengembalikan 409 (duplicate), 400 (status invalid/wrong_event), atau 404 (not_found)
      // beserta detail terstruktur pada `err.data` agar UI Scanner menampilkan notifikasi kuning/merah secara akurat.
      if (
        err instanceof ApiError &&
        err.data &&
        typeof err.data === 'object' &&
        'outcome' in err.data
      ) {
        const resultData = err.data as Omit<QrCheckInResult, 'message'>;
        return {
          ...resultData,
          message: err.message,
        };
      }
      throw err;
    }
  },

  async getRecentAttendances(limit = 12, eventId?: number): Promise<AttendanceHistoryItem[]> {
    const query = new URLSearchParams();
    query.set('limit', String(limit));
    if (eventId !== undefined) {
      query.set('event_id', String(eventId));
    }
    return apiRequest<AttendanceHistoryItem[]>(`/api/attendances?${query.toString()}`);
  },

  async exportRegistrationsCsv(params: AdminRegistrationFilterParams = {}): Promise<void> {
    const qs = buildRegistrationFilterQuery(params);
    const { blob, filename } = await apiFetchBlob(
      `/api/registrations/export${qs ? `?${qs}` : ''}`
    );

    const dateStamp = new Date().toISOString().slice(0, 10);
    const downloadName = filename || `eventflow-participants-${dateStamp}.csv`;

    const objectUrl = URL.createObjectURL(blob);
    try {
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.setAttribute('download', downloadName);
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  },
};
