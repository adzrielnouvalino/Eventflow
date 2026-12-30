import type { Request, Response } from 'express';
import { getAdminDashboardSummary } from '../services/admin.service';
import { sendSuccess } from '../utils/response';

export async function getAdminDashboardController(
  _req: Request,
  res: Response
): Promise<void> {
  const summary = await getAdminDashboardSummary();
  sendSuccess(res, 'Statistik dashboard admin berhasil diambil.', summary, 200);
}
