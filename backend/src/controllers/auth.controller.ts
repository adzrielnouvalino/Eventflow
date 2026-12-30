import type { Request, Response } from 'express';
import { AUTH_COOKIE_NAME, getAuthCookieOptions } from '../middlewares/auth.middleware';
import {
  loginUser,
  registerUser,
  requestPasswordReset,
  resetPassword,
} from '../services/auth.service';
import { AppError, sendSuccess } from '../utils/response';

export async function registerController(req: Request, res: Response): Promise<void> {
  const { name, email, password, institution } = req.body ?? {};
  const { user, token } = await registerUser({ name, email, password, institution });

  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(true));
  sendSuccess(res, 'Registrasi akun berhasil.', user, 201);
}

export async function loginController(req: Request, res: Response): Promise<void> {
  const { email, password } = req.body ?? {};
  const { user, token } = await loginUser({ email, password });

  res.cookie(AUTH_COOKIE_NAME, token, getAuthCookieOptions(true));
  sendSuccess(res, 'Berhasil masuk ke akun EventFlow.', user, 200);
}

export async function logoutController(_req: Request, res: Response): Promise<void> {
  res.clearCookie(AUTH_COOKIE_NAME, getAuthCookieOptions(false));
  sendSuccess(res, 'Berhasil keluar dari sesi.', null, 200);
}

export async function meController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError('Autentikasi diperlukan.', 401);
  }
  sendSuccess(res, 'Data profil pengguna berhasil diambil.', req.user, 200);
}

export async function forgotPasswordController(req: Request, res: Response): Promise<void> {
  const { email } = req.body ?? {};
  const result = await requestPasswordReset(email);
  sendSuccess(
    res,
    'Jika email terdaftar, instruksi dan token pemulihan password telah dikirim (berlaku 30 menit).',
    result,
    200
  );
}

export async function resetPasswordController(req: Request, res: Response): Promise<void> {
  const { token, newPassword, password } = req.body ?? {};
  await resetPassword({ token, newPassword, password });
  sendSuccess(res, 'Password berhasil diperbarui. Silakan masuk dengan password baru Anda.', null, 200);
}
