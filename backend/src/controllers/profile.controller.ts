import type { Request, Response } from 'express';
import { removeFileSafe } from '../middlewares/upload.middleware';
import {
  changeUserPassword,
  getProfileSummary,
  getUserAttendanceHistory,
  updateUserProfile,
  type ChangePasswordInput,
  type UpdateProfileInput,
} from '../services/profile.service';
import { AppError, sendSuccess } from '../utils/response';

export async function getProfileSummaryController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError('Autentikasi diperlukan.', 401);
  }

  const summary = await getProfileSummary(req.user);
  sendSuccess(res, 'Ringkasan profil pengguna berhasil diambil.', summary, 200);
}

export async function getProfileAttendancesController(
  req: Request,
  res: Response
): Promise<void> {
  if (!req.user) {
    throw new AppError('Autentikasi diperlukan.', 401);
  }

  const history = await getUserAttendanceHistory(req.user.id);
  sendSuccess(res, 'Riwayat kehadiran event berhasil diambil.', history, 200);
}

export async function updateProfileController(req: Request, res: Response): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Autentikasi diperlukan.', 401);
    }

    const updated = await updateUserProfile(
      req.user.id,
      (req.body ?? {}) as UpdateProfileInput,
      req.file
    );

    sendSuccess(res, 'Data diri profil berhasil diperbarui.', updated, 200);
  } catch (err) {
    removeFileSafe(req.file?.path);
    throw err;
  }
}

export async function changePasswordController(req: Request, res: Response): Promise<void> {
  if (!req.user) {
    throw new AppError('Autentikasi diperlukan.', 401);
  }

  await changeUserPassword(req.user.id, (req.body ?? {}) as ChangePasswordInput);
  sendSuccess(res, 'Password berhasil diperbarui.', null, 200);
}
