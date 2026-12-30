import { Router } from 'express';
import {
  checkInController,
  listAttendancesController,
} from '../controllers/attendance.controller';
import { authMiddleware } from '../middlewares/auth.middleware';
import { qrScanRateLimiter } from '../middlewares/rateLimit.middleware';
import { requireRole } from '../middlewares/role.middleware';

const router = Router();

router.post(
  '/check-in',
  authMiddleware,
  requireRole('admin'),
  qrScanRateLimiter,
  checkInController
);

router.get('/', authMiddleware, requireRole('admin'), listAttendancesController);

export default router;
