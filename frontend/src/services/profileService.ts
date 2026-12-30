import type { ProfileSummary, User, UserAttendanceItem } from '../types';
import { apiRequest } from './api';

const ALLOWED_AVATAR_MIME = ['image/jpeg', 'image/png'];
const ALLOWED_AVATAR_EXT = ['jpg', 'jpeg', 'png'];
const MAX_AVATAR_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

export function validateAvatarFile(file: File): void {
  if (!file || file.size === 0) {
    throw new Error('File foto profil tidak boleh kosong.');
  }

  const parts = file.name.split('.');
  const ext = parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';

  if (!ALLOWED_AVATAR_MIME.includes(file.type) || !ALLOWED_AVATAR_EXT.includes(ext)) {
    throw new Error('Format foto profil harus berupa JPG atau PNG.');
  }

  if (file.size > MAX_AVATAR_SIZE_BYTES) {
    throw new Error('Ukuran foto profil maksimal 2 MB.');
  }
}

export interface UpdateProfilePayload {
  name: string;
  institution: string;
  avatarFile?: File | null;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export const profileService = {
  async getSummary(): Promise<ProfileSummary> {
    return apiRequest<ProfileSummary>('/api/profile/summary');
  },

  async getAttendances(): Promise<UserAttendanceItem[]> {
    return apiRequest<UserAttendanceItem[]>('/api/profile/attendances');
  },

  async updateProfile(payload: UpdateProfilePayload): Promise<User> {
    if (payload.avatarFile) {
      validateAvatarFile(payload.avatarFile);
      const formData = new FormData();
      formData.append('name', payload.name.trim());
      formData.append('institution', payload.institution.trim());
      formData.append('avatar', payload.avatarFile);

      return apiRequest<User>('/api/profile', {
        method: 'PATCH',
        body: formData,
      });
    }

    return apiRequest<User>('/api/profile', {
      method: 'PATCH',
      body: {
        name: payload.name.trim(),
        institution: payload.institution.trim(),
      },
    });
  },

  async changePassword(payload: ChangePasswordPayload): Promise<void> {
    await apiRequest<null>('/api/profile/password', {
      method: 'PATCH',
      body: {
        current_password: payload.currentPassword,
        new_password: payload.newPassword,
      },
    });
  },
};
