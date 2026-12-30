import type { BookmarkedEvent } from '../types';
import { apiRequest } from './api';

export const bookmarkService = {
  async getBookmarks(): Promise<BookmarkedEvent[]> {
    return apiRequest<BookmarkedEvent[]>('/api/bookmarks');
  },

  async addBookmark(eventId: number): Promise<BookmarkedEvent> {
    return apiRequest<BookmarkedEvent>(`/api/bookmarks/${eventId}`, {
      method: 'POST',
    });
  },

  async removeBookmark(eventId: number): Promise<void> {
    await apiRequest<null>(`/api/bookmarks/${eventId}`, {
      method: 'DELETE',
    });
  },
};
