import type { User, UserRole } from '../types';
import { ApiError, apiRequest, apiRequestEnvelope } from './api';

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  institution: string;
}

export interface PasswordResetRequestResult {
  message: string;
  expiresInMinutes: number;
}

// Kredensial sesuai persis dengan backend/database/seed.sql
const SEED_DEMO_CREDENTIALS: Record<UserRole, { email: string; password: string }> = {
  admin: {
    email: 'admin@eventflow.id',
    password: 'admin1234',
  },
  participant: {
    email: 'peserta@eventflow.id',
    password: 'peserta1234',
  },
};

export const authService = {
  async getMe(): Promise<User | null> {
    try {
      return await apiRequest<User>('/api/auth/me');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return null;
      }
      throw err;
    }
  },

  async login(email: string, password: string): Promise<User> {
    return apiRequest<User>('/api/auth/login', {
      method: 'POST',
      body: {
        email: email.trim().toLowerCase(),
        password,
      },
    });
  },

  async loginAsDemoRole(role: UserRole): Promise<User> {
    const creds = SEED_DEMO_CREDENTIALS[role];
    return authService.login(creds.email, creds.password);
  },

  async register(payload: RegisterPayload): Promise<User> {
    return apiRequest<User>('/api/auth/register', {
      method: 'POST',
      body: {
        name: payload.name.trim(),
        email: payload.email.trim().toLowerCase(),
        password: payload.password,
        institution: payload.institution.trim(),
      },
    });
  },

  async logout(): Promise<void> {
    await apiRequest<null>('/api/auth/logout', {
      method: 'POST',
    });
  },

  async requestPasswordReset(email: string): Promise<PasswordResetRequestResult> {
    const envelope = await apiRequestEnvelope<{ expires_in_minutes?: number } | null>(
      '/api/auth/forgot-password',
      {
        method: 'POST',
        body: { email: email.trim().toLowerCase() },
      }
    );

    return {
      message: envelope.message,
      expiresInMinutes: envelope.data?.expires_in_minutes ?? 30,
    };
  },

  async resetPassword(token: string, newPassword: string): Promise<void> {
    await apiRequest<null>('/api/auth/reset-password', {
      method: 'POST',
      body: {
        token: token.trim(),
        newPassword,
      },
    });
  },
};
