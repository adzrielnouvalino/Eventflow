import type {
  EventFilterType,
  EventStatus,
  EventUpsertPayload,
  EventWithQuota,
} from '../types';
import { ApiError, apiRequest } from './api';

export interface GetEventsParams {
  search?: string;
  filter?: EventFilterType;
}

export interface AdminEventFilterParams {
  search?: string;
  status?: 'all' | EventStatus;
}

function buildEventRequestBody(payload: EventUpsertPayload): FormData | Record<string, unknown> {
  if (payload.banner_file) {
    const formData = new FormData();
    formData.append('title', payload.title.trim());
    formData.append('slug', payload.slug.trim());
    formData.append('description', payload.description.trim());
    formData.append('event_date', payload.event_date);
    formData.append('location', payload.location.trim());
    formData.append('quota', String(payload.quota));
    formData.append('price', String(Math.round(payload.price)));
    formData.append('status', payload.status);
    formData.append('banner', payload.banner_file);
    return formData;
  }

  return {
    title: payload.title.trim(),
    slug: payload.slug.trim(),
    description: payload.description.trim(),
    event_date: payload.event_date,
    location: payload.location.trim(),
    quota: payload.quota,
    price: Math.round(payload.price),
    banner_url: payload.banner_url.trim(),
    status: payload.status,
  };
}

export const eventService = {
  async getPublicEvents(params: GetEventsParams = {}): Promise<EventWithQuota[]> {
    const query = new URLSearchParams();
    if (params.search?.trim()) {
      query.set('search', params.search.trim());
    }
    if (params.filter && params.filter !== 'all') {
      query.set('filter', params.filter);
    }

    const qs = query.toString();
    return apiRequest<EventWithQuota[]>(`/api/events${qs ? `?${qs}` : ''}`);
  },

  async getEventBySlug(slug: string): Promise<EventWithQuota | null> {
    try {
      return await apiRequest<EventWithQuota>(`/api/events/${encodeURIComponent(slug)}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        return null;
      }
      throw err;
    }
  },

  async getAdminEvents(params: AdminEventFilterParams = {}): Promise<EventWithQuota[]> {
    const query = new URLSearchParams();
    if (params.search?.trim()) {
      query.set('search', params.search.trim());
    }
    if (params.status && params.status !== 'all') {
      query.set('status', params.status);
    }

    const qs = query.toString();
    return apiRequest<EventWithQuota[]>(`/api/events/admin/all${qs ? `?${qs}` : ''}`);
  },

  async createEvent(payload: EventUpsertPayload): Promise<EventWithQuota> {
    return apiRequest<EventWithQuota>('/api/events', {
      method: 'POST',
      body: buildEventRequestBody(payload),
    });
  },

  async updateEvent(eventId: number, payload: EventUpsertPayload): Promise<EventWithQuota> {
    return apiRequest<EventWithQuota>(`/api/events/${eventId}`, {
      method: 'PUT',
      body: buildEventRequestBody(payload),
    });
  },

  async updateEventStatus(eventId: number, status: EventStatus): Promise<EventWithQuota> {
    return apiRequest<EventWithQuota>(`/api/events/${eventId}/status`, {
      method: 'PATCH',
      body: { status },
    });
  },

  async deleteEvent(eventId: number): Promise<void> {
    await apiRequest<null>(`/api/events/${eventId}`, {
      method: 'DELETE',
    });
  },
};
